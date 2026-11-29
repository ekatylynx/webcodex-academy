import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { Type } from '@sinclair/typebox'
import matter from 'gray-matter'

import { AppDataSource } from '../../db/data-source.js'
import { buildArticlePath } from './article-path.js'
import {
  serializeContentWrite,
  syncLocalContent,
} from './content-sync.js'
import {
  GithubContentError,
  githubContentService,
} from './github-content.service.js'

const Uuid = Type.String({ format: 'uuid' })

const ContentFields = {
  title: Type.String({ minLength: 1, maxLength: 240 }),
  summary: Type.String({ maxLength: 1000 }),
  markdown: Type.String({ minLength: 1 }),
  status: Type.Union([
    Type.Literal('draft'),
    Type.Literal('published'),
  ]),
  estimatedReadMinutes: Type.Integer({
    minimum: 1,
    maximum: 180,
  }),
}

const CreateArticleSchema = Type.Object({
  ...ContentFields,
  chapterId: Uuid,
  slug: Type.String({
    minLength: 1,
    maxLength: 80,
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  }),
})

const UpdateArticleSchema = Type.Object({
  ...ContentFields,
  expectedSha: Type.String({
    pattern: '^[a-f0-9]{40}$',
  }),
})

type CreateArticle = Static<typeof CreateArticleSchema>
type UpdateArticle = Static<typeof UpdateArticleSchema>

interface ArticleRow {
  id: string
  slug: string
  chapterId: string
  contentPath: string
  position: number
}

function validateSize(content: string): void {
  if (Buffer.byteLength(content, 'utf8') > 512 * 1024) {
    throw new Error('Article exceeds 512 KiB')
  }
}

export const adminArticleRoutes: FastifyPluginAsync
  = async (app) => {
    // Список для административного редактора.
    app.get('/articles', async () => {
      return AppDataSource.query(`
        SELECT
          id,
          title,
          slug,
          status,
          position,
          chapter_id AS "chapterId"
        FROM articles
        ORDER BY
          chapter_id,
          position,
          id
        LIMIT 500
      `)
    })

    // Загрузить существующую статью для редактирования.
    app.get<{ Params: { id: string } }>(
      '/articles/:id',
      {
        schema: {
          params: Type.Object({ id: Uuid }),
        },
      },
      async (request, reply) => {
        const rows = await AppDataSource.query(
          `
          SELECT
            id, slug,
            chapter_id AS "chapterId",
            content_path AS "contentPath",
            position
          FROM articles
          WHERE id = $1
          `,
          [request.params.id],
        ) as ArticleRow[]

        const article = rows[0]

        if (!article) {
          return reply.code(404).send({
            error: 'Article not found',
          })
        }

        const file = await githubContentService.getFile(
          article.contentPath,
        )

        if (!file) {
          return reply.code(404).send({
            error: 'Markdown file not found in GitHub',
          })
        }

        const parsed = matter(file.content)

        if (parsed.data.id !== article.id) {
          return reply.code(409).send({
            error: 'Article UUID does not match Markdown',
          })
        }

        return {
          ...article,
          title: parsed.data.title,
          summary: parsed.data.summary ?? '',
          status: parsed.data.status,
          estimatedReadMinutes:
            parsed.data.estimatedReadMinutes ?? 5,
          markdown: parsed.content,
          gitSha: file.sha,
        }
      },
    )

    // Создать новую статью.
    app.post<{ Body: CreateArticle }>(
      '/articles',
      {
        schema: { body: CreateArticleSchema },
        bodyLimit: 600 * 1024,
      },
      async (request, reply) => {
        const input = request.body

        try {
          const result = await serializeContentWrite(
            async () => {
              const path = await buildArticlePath(
                input.chapterId,
                input.slug,
              )

              const existing = await AppDataSource.query(
                `
                SELECT id
                FROM articles
                WHERE chapter_id = $1 AND slug = $2
                `,
                [input.chapterId, input.slug],
              ) as Array<{ id: string }>

              if (existing.length > 0) {
                throw new GithubContentError(
                  409,
                  'Article slug already exists',
                )
              }

              const positions = await AppDataSource.query(
                `
                SELECT
                  COALESCE(MAX(position), -10) + 10
                    AS position
                FROM articles
                WHERE chapter_id = $1
                `,
                [input.chapterId],
              ) as Array<{ position: number }>

              const id = randomUUID()

              const content = matter.stringify(
                `${input.markdown.trimEnd()}\n`,
                {
                  id,
                  title: input.title,
                  slug: input.slug,
                  summary: input.summary,
                  status: input.status,
                  position: positions[0]?.position,
                  estimatedReadMinutes:
                    input.estimatedReadMinutes,
                },
              )

              validateSize(content)

              const gitSha
                = await githubContentService.saveFile(
                  path,
                  content,
                )

              let syncStatus = 'synced'

              try {
                await syncLocalContent()
              }
              catch (error) {
                app.log.error(error, 'Content sync failed')
                syncStatus = 'pending_sync'
              }

              return { id, path, gitSha, syncStatus }
            },
          )

          return reply.code(201).send(result)
        }
        catch (error) {
          if (error instanceof GithubContentError) {
            return reply.code(error.status).send({
              error: error.message,
            })
          }

          if (
            error instanceof Error
            && error.message.includes('512 KiB')
          ) {
            return reply.code(413).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // Обновить содержимое без изменения UUID и пути.
    app.put<{
      Params: { id: string }
      Body: UpdateArticle
    }>(
      '/articles/:id',
      {
        schema: {
          params: Type.Object({ id: Uuid }),
          body: UpdateArticleSchema,
        },
        bodyLimit: 600 * 1024,
      },
      async (request, reply) => {
        try {
          const result = await serializeContentWrite(
            async () => {
              const rows = await AppDataSource.query(
                `
                SELECT
                  id, slug,
                  chapter_id AS "chapterId",
                  content_path AS "contentPath",
                  position
                FROM articles
                WHERE id = $1
                `,
                [request.params.id],
              ) as ArticleRow[]

              const article = rows[0]

              if (!article) {
                throw new GithubContentError(
                  404,
                  'Article not found',
                )
              }

              const content = matter.stringify(
                `${request.body.markdown.trimEnd()}\n`,
                {
                  id: article.id,
                  slug: article.slug,
                  title: request.body.title,
                  summary: request.body.summary,
                  status: request.body.status,
                  position: article.position,
                  estimatedReadMinutes:
                    request.body.estimatedReadMinutes,
                },
              )

              validateSize(content)

              const gitSha
                = await githubContentService.saveFile(
                  article.contentPath,
                  content,
                  request.body.expectedSha,
                )

              let syncStatus = 'synced'

              try {
                await syncLocalContent()
              }
              catch (error) {
                app.log.error(error, 'Content sync failed')
                syncStatus = 'pending_sync'
              }

              return {
                id: article.id,
                gitSha,
                syncStatus,
              }
            },
          )

          return result
        }
        catch (error) {
          if (error instanceof GithubContentError) {
            return reply.code(error.status).send({
              error: error.message,
            })
          }

          if (
            error instanceof Error
            && error.message.includes('512 KiB')
          ) {
            return reply.code(413).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // Повторить синхронизацию после неудачного pull/import.
    app.post('/content/sync', async () => {
      await serializeContentWrite(syncLocalContent)

      return { synced: true }
    })
  }
