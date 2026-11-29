import { AppDataSource } from '../../db/data-source.js'

interface PathRow {
  volumeSlug: string
  sectionSlug: string
  chapterSlugs: string[]
  rootReached: boolean
}

const safeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export async function buildArticlePath(
  chapterId: string,
  articleSlug: string,
): Promise<string> {
  if (!safeSlug.test(articleSlug)) {
    throw new Error('Invalid article slug')
  }

  const rows = await AppDataSource.query(
    `
    WITH RECURSIVE ancestry AS (
      SELECT
        id, parent_id, section_id, slug,
        0 AS depth
      FROM chapters
      WHERE id = $1

      UNION ALL

      SELECT
        parent.id,
        parent.parent_id,
        parent.section_id,
        parent.slug,
        child.depth + 1
      FROM chapters parent
      JOIN ancestry child
        ON parent.id = child.parent_id
      WHERE child.depth < 20
    )

    SELECT
      v.slug AS "volumeSlug",
      s.slug AS "sectionSlug",
      ARRAY_AGG(ancestry.slug ORDER BY ancestry.depth DESC)
        AS "chapterSlugs",
      BOOL_OR(ancestry.parent_id IS NULL)
        AS "rootReached"

    FROM ancestry
    JOIN sections s ON s.id = ancestry.section_id
    JOIN volumes v ON v.id = s.volume_id

    GROUP BY v.slug, s.slug
    `,
    [chapterId],
  ) as PathRow[]

  const row = rows[0]

  if (!row || !row.rootReached) {
    throw new Error('Chapter not found or hierarchy is invalid')
  }

  const segments = [
    row.volumeSlug,
    row.sectionSlug,
    ...row.chapterSlugs,
    articleSlug,
  ]

  if (!segments.every(slug => safeSlug.test(slug))) {
    throw new Error('Unsafe catalog path')
  }

  return [
    'articles',
    row.volumeSlug,
    row.sectionSlug,
    ...row.chapterSlugs,
    `${articleSlug}.md`,
  ].join('/')
}
