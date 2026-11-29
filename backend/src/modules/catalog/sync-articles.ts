import type { ArticleStatus } from './entities/article.entity.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import fg from 'fast-glob'
import matter from 'gray-matter'
import { IsNull } from 'typeorm'
import { AppDataSource } from '../../db/data-source.js'

import { articlesRoot, resolveArticlePath } from './content-path.js'
import { Article } from './entities/article.entity.js'
import { Chapter } from './entities/chapter.entity.js'
import { Section } from './entities/section.entity.js'
import { Volume } from './entities/volume.entity.js'
import { extractSearchText } from './search/extract-search-text.js'

/*
slug pattern: javascript, javascript-basics, scope-and-closures
incorrect: JavaScript, javascript_basics, -javascript, javascript--
*/
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const statuses = ['draft', 'published', 'archived'] as const
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type ArticleMetadata = Pick<
  Article,
  | 'id'
  | 'title'
  | 'slug'
  | 'summary'
  | 'status'
  | 'position'
  | 'estimatedReadMinutes'
>

function readMetadata(
  data: Record<string, unknown>,
  file: string,
): ArticleMetadata {
  const { id, title, slug, summary, status, position, estimatedReadMinutes } = data

  const errors: string[] = []

  if (typeof id !== 'string' || !uuidPattern.test(id)) {
    errors.push('id: must be a valid UUID')
  }

  if (typeof title !== 'string' || !title.trim()) {
    errors.push('title: must be a non-empty string')
  }
  else if (title.length > 240) {
    errors.push(`title: exceeds 240 chars (${title.length})`)
  }

  if (typeof slug !== 'string') {
    errors.push('slug: must be a string')
  }
  else if (!slugPattern.test(slug)) {
    errors.push(`slug: "${slug}" does not match ${slugPattern}`)
  }
  else if (slug.length > 120) {
    errors.push(`slug: exceeds 120 chars (${slug.length})`)
  }

  if (!statuses.includes(status as ArticleStatus)) {
    errors.push(
      `status: ${JSON.stringify(status)} not in [${statuses.join(', ')}]`,
    )
  }

  if (!Number.isInteger(position)) {
    errors.push(`position: ${JSON.stringify(position)} is not an integer`)
  }
  else if ((position as number) < 0) {
    errors.push(`position: must be >= 0 (got ${position})`)
  }

  if (estimatedReadMinutes !== undefined) {
    if (!Number.isInteger(estimatedReadMinutes)) {
      errors.push(
        `estimatedReadMinutes: ${JSON.stringify(estimatedReadMinutes)} is not an integer`,
      )
    }
    else if ((estimatedReadMinutes as number) <= 0) {
      errors.push(
        `estimatedReadMinutes: must be > 0 (got ${estimatedReadMinutes})`,
      )
    }
  }

  if (summary !== undefined && typeof summary !== 'string') {
    errors.push(`summary: must be a string (got ${typeof summary})`)
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid article frontmatter in ${file}:\n  - ${errors.join('\n  - ')}`,
    )
  }

  return {
    id: id as string,
    title: title as string,
    slug: slug as string,
    summary: (summary as string | undefined) ?? null,
    status: status as ArticleStatus,
    position: position as number,
    estimatedReadMinutes:
      (estimatedReadMinutes as number | undefined) ?? null,
  }
}

async function syncArticles(): Promise<void> {
  await AppDataSource.initialize()

  try {
    const files = await fg('**/*.md', {
      cwd: articlesRoot,
      onlyFiles: true,
      followSymbolicLinks: false,
    })

    await AppDataSource.transaction(async (manager) => {
      const volumes = manager.getRepository(Volume)
      const sections = manager.getRepository(Section)
      const chapters = manager.getRepository(Chapter)
      const articles = manager.getRepository(Article)

      // Если CONTENT_ROOT ошибочно указывает на пустой каталог,
      // не удаляем весь поисковый индекс. Но полностью пустой
      // каталог допустим для новой БД без статей.
      if (files.length === 0) {
        const rows = await manager.query(
          'SELECT COUNT(*)::int AS count FROM articles',
        ) as Array<{ count: number }>

        if ((rows[0]?.count ?? 0) > 0) {
          throw new Error(
            `No Markdown articles found in ${articlesRoot}, `
            + 'but PostgreSQL still contains articles. '
            + 'Check CONTENT_ROOT before synchronizing.',
          )
        }
      }

      const indexedArticleIds: string[] = []

      const processedIds = new Map<string, string>()

      for (const file of files.sort()) {
        // 1. Нормализуем относительный путь.
        const normalizedFile = file.replaceAll('\\', '/')
        const parts = normalizedFile.split('/')

        // Минимальная структура:
        // volume / section / chapter / article.md
        //
        // Вложенные главы также поддерживаются:
        // volume / section / chapter / subchapter / article.md
        if (
          parts.length < 4
          || !parts.at(-1)?.endsWith('.md')
        ) {
          throw new Error(
            `Unsupported article path: ${file}`,
          )
        }

        const volumeSlug = parts[0]
        const sectionSlug = parts[1]

        // Все главы между разделом и Markdown-файлом.
        const chapterSlugs = parts.slice(2, -1)

        // Последний компонент — имя файла.
        const fileName = parts.at(-1)!

        const relativePath = path.posix.join(
          'articles',
          ...parts,
        )

        const absolutePath = resolveArticlePath(relativePath)

        console.log(`Processing: ${relativePath}`)

        // 2. Читаем Markdown и проверяем frontmatter.
        const markdown = await fs.readFile(
          absolutePath,
          'utf8',
        )

        const { data, content } = matter(markdown)
        const metadata = readMetadata(data, relativePath)
        const searchText = extractSearchText(content)

        // Проверяем согласованность имени файла и slug.
        const expectedFileName = `${metadata.slug}.md`

        if (fileName !== expectedFileName) {
          throw new Error(
            `File name mismatch in ${relativePath}: `
            + `expected "${expectedFileName}", got "${fileName}"`,
          )
        }

        // Проверяем, что UUID не повторяется
        // в разных Markdown-файлах.
        const previousPath = processedIds.get(metadata.id)

        if (previousPath) {
          throw new Error(
            `Duplicate article UUID ${metadata.id}: `
            + `"${previousPath}" and "${relativePath}"`,
          )
        }

        processedIds.set(metadata.id, relativePath)

        // 3. Находим том.
        const volume = await volumes.findOneBy({
          slug: volumeSlug,
        })

        if (!volume) {
          throw new Error(
            `Volume not found: ${volumeSlug} `
            + `(article: ${relativePath})`,
          )
        }

        // 4. Находим раздел внутри тома.
        const section = await sections.findOneBy({
          volumeId: volume.id,
          slug: sectionSlug,
        })

        if (!section) {
          throw new Error(
            `Section not found: ${sectionSlug} `
            + `(volume: ${volumeSlug})`,
          )
        }

        // 5. Последовательно находим вложенные главы.
        //
        // Первая глава:
        //   parentId IS NULL
        //
        // Каждая следующая:
        //   parentId = ID предыдущей главы
        let parentChapterId: string | null = null

        for (const chapterSlug of chapterSlugs) {
          const chapter = await chapters.findOneBy({
            sectionId: section.id,

            parentId: parentChapterId === null
              ? IsNull()
              : parentChapterId,

            slug: chapterSlug,
          })

          if (!chapter) {
            throw new Error(
              `Chapter not found: "${chapterSlug}" `
              + `(parentId: ${parentChapterId ?? 'NULL'}, `
              + `article: ${relativePath})`,
            )
          }

          parentChapterId = chapter.id
        }

        // После цикла parentChapterId содержит
        // идентификатор конечной главы.

        if (parentChapterId === null) {
          throw new Error(
            `Article has no chapter: ${relativePath}`,
          )
        }

        const chapterId = parentChapterId

        // 6. Ищем существующую статью по постоянному UUID.
        const existing = await articles.findOneBy({
          id: metadata.id,
        })

        // 7. Проверяем, не занят ли путь другой статьёй.
        const pathOwner = await articles.findOneBy({
          contentPath: relativePath,
        })

        if (pathOwner && pathOwner.id !== metadata.id) {
          throw new Error(
            `Content path already belongs to another article: ${relativePath}`,
          )
        }

        // 8. Обновляем существующую запись или создаём новую.
        if (existing) {
          Object.assign(existing, metadata, {
            chapterId,
            contentPath: relativePath,
          })

          await articles.save(existing)
        }
        else {
          const newArticle = articles.create({
            ...metadata,
            chapterId,
            contentPath: relativePath,
          })

          await articles.save(newArticle)
        }

        await manager.query(
          `
          INSERT INTO article_search_index (
            article_id,
            title,
            summary,
            body_text
          )
          VALUES ($1, $2, $3, $4)

          ON CONFLICT (article_id)
          DO UPDATE SET
            title = EXCLUDED.title,
            summary = EXCLUDED.summary,
            body_text = EXCLUDED.body_text,
            updated_at = now()
          `,
          [
            metadata.id,
            metadata.title,
            metadata.summary ?? '',
            searchText,
          ],
        )

        indexedArticleIds.push(metadata.id)

        console.log(
          `Synced: ${relativePath} `
          + `(chapterId: ${chapterId})`,
        )
      }

      // Статьи без Markdown сохраняем в PostgreSQL: на них могут
      // ссылаться избранное, прогресс и пройденные тесты.
      // Вместо удаления выводим диагностическое предупреждение.
      const missingArticles = await manager.query(
        `
        SELECT id, content_path AS "contentPath"
        FROM articles
        WHERE NOT (id = ANY($1::uuid[]))
        ORDER BY content_path
        LIMIT 20
        `,
        [indexedArticleIds],
      ) as Array<{ id: string, contentPath: string }>

      if (missingArticles.length > 0) {
        console.warn(
          '[sync-articles] Articles without a Markdown source:',
          missingArticles,
        )
      }

      await manager.query(
        `
        DELETE FROM article_search_index
        WHERE NOT (
          article_id = ANY($1::uuid[])
        )
        `,
        [indexedArticleIds],
      )

      // Обновляем словарь для поиска с опечатками.
      //
      // Делаем это только после обработки ВСЕХ статей,
      // чтобы словарь отражал актуальный поисковый индекс.

      // 1. Удаляем прежний словарь.
      await manager.query(`
        DELETE FROM article_search_dictionary
      `)

      // 2. Собираем уникальные слова из поискового текста.
      await manager.query(`
        INSERT INTO article_search_dictionary (
          word,
          document_count
        )
        SELECT
          word,
          ndoc
        FROM ts_stat(
          'SELECT
            to_tsvector(
              ''simple'',
              i.title || '' '' || i.summary || '' '' || i.body_text
            )
          FROM article_search_index AS i
          JOIN articles AS a ON a.id = i.article_id
          JOIN chapters AS c ON c.id = a.chapter_id
          JOIN sections AS s ON s.id = c.section_id
          JOIN volumes AS v ON v.id = s.volume_id
          WHERE a.status = ''published''
            AND s.is_published = true
            AND v.is_published = true'
        )
        WHERE char_length(word) BETWEEN 4 AND 64
      `)
    })
  }
  finally {
    await AppDataSource.destroy()
  }
}

syncArticles().catch((error: unknown) => {
  console.error('Article synchronization failed:', error)
  process.exitCode = 1
})
