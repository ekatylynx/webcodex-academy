import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'
import matter from 'gray-matter'

import { AppDataSource } from '../../../db/data-source.js'
import {
  serializeContentWrite,
  syncLocalContent,
} from '../content-sync.js'
import {
  commitMarkdownChanges,
  getGitBase,
} from '../github-batch.service.js'
import { githubContentService } from '../github-content.service.js'

const ParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

const MoveSchema = Type.Object({
  direction: Type.Union([
    Type.Literal('up'),
    Type.Literal('down'),
  ]),
})

type Params = Static<typeof ParamsSchema>
type MoveBody = Static<typeof MoveSchema>

interface ArticleRow {
  id: string
  contentPath: string
  position: number
  chapterId: string
}

export const adminArticleOrderRoutes: FastifyPluginAsync
  = async (app) => {
    app.post<{
      Params: Params
      Body: MoveBody
    }>(
      '/articles/:id/move',
      {
        schema: {
          params: ParamsSchema,
          body: MoveSchema,
        },
      },
      async (request, reply) => {
        const { id } = request.params
        const { direction } = request.body

        try {
          const result = await serializeContentWrite(
            async () => {
              const selected = await AppDataSource.query(
                `
                SELECT chapter_id AS "chapterId"
                FROM articles
                WHERE id = $1
                `,
                [id],
              ) as Array<{ chapterId: string }>

              if (!selected[0]) {
                return { status: 'not_found' as const }
              }

              const rows = await AppDataSource.query(
                `
                SELECT
                  id,
                  chapter_id AS "chapterId",
                  content_path AS "contentPath",
                  position
                FROM articles
                WHERE chapter_id = $1
                ORDER BY position, id
                `,
                [selected[0].chapterId],
              ) as ArticleRow[]

              const index = rows.findIndex(
                article => article.id === id,
              )

              const nextIndex
                = index + (direction === 'up' ? -1 : 1)

              if (index < 0) {
                return { status: 'not_found' as const }
              }

              if (
                nextIndex < 0
                || nextIndex >= rows.length
              ) {
                return { status: 'boundary' as const }
              }

              const initialPositions = rows.map(
                article => article.position,
              )

              const current = rows[index]!
              const neighbor = rows[nextIndex]!

              rows[index] = neighbor
              rows[nextIndex] = current

              // Если позиции уникальны, достаточно
              // обновить только два файла.
              const uniquePositions
                = new Set(initialPositions).size
                  === initialPositions.length

              const updates = uniquePositions
                ? [
                    {
                      article: rows[index],
                      position: initialPositions[index],
                    },
                    {
                      article: rows[nextIndex],
                      position: initialPositions[nextIndex],
                    },
                  ]
                : rows.map((article, position) => ({
                    article,
                    position: position * 10,
                  }))

              const base = await getGitBase()

              const changes: Array<{
                path: string
                content: string
              }> = []

              for (const update of updates) {
                // Читаем файл из зафиксированного Git-коммита.
                const file = await githubContentService.getFile(
                  update.article.contentPath,
                  base.headSha,
                )

                if (!file) {
                  throw new Error(
                    `Markdown not found: ${update.article.contentPath}`,
                  )
                }

                const parsed = matter(file.content)

                // Проверяем, что это действительно нужная статья.
                if (parsed.data.id !== update.article.id) {
                  throw new Error(
                    `Article UUID does not match: ${update.article.contentPath}`,
                  )
                }

                // Перед изменением позиции проверяем,
                // что PostgreSQL и GitHub синхронизированы.
                if (parsed.data.position !== update.article.position) {
                  throw Object.assign(
                    new Error(
                      'Article positions are not synchronized. '
                      + 'Run content sync before reordering.',
                    ),
                    { statusCode: 409 },
                  )
                }

                // Подготавливаем Markdown с новой позицией.
                changes.push({
                  path: update.article.contentPath,
                  content: matter.stringify(parsed.content, {
                    ...parsed.data,
                    position: update.position,
                  }),
                })
              }

              // Сохраняем все изменения одним Git-коммитом.
              await commitMarkdownChanges(base, changes)

              let syncStatus:
                'synced' | 'pending_sync' = 'synced'

              try {
                await syncLocalContent()
              }
              catch (error) {
                app.log.error(error, 'Article reorder sync failed')
                syncStatus = 'pending_sync'
              }

              return {
                status: 'ok' as const,
                syncStatus,
              }
            },
          )

          if (result.status === 'not_found') {
            return reply.code(404).send({
              error: 'Article not found',
            })
          }

          if (result.status === 'boundary') {
            return reply.code(409).send({
              error: 'Article is already at the boundary',
            })
          }

          return { reordered: true, syncStatus: result.syncStatus }
        }
        catch (error) {
          const statusCode
            = (error as { statusCode?: number }).statusCode

          if (statusCode === 409) {
            return reply.code(409).send({
              error: (error as Error).message,
            })
          }

          throw error
        }
      },
    )
  }
