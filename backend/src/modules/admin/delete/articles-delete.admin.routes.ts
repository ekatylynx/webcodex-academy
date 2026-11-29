import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'
import matter from 'gray-matter'

import { AppDataSource } from '../../../db/data-source.js'

import {
  serializeContentWrite,
  syncLocalContent,
} from '../content-sync.js'

import {
  GithubContentError,
  githubContentService,
} from '../github-content.service.js'

interface ArticleRow {
  id: string
  contentPath: string
  status: 'draft' | 'published' | 'archived'
}

interface DependencyCounts {
  progress: number
  favorites: number
  linkedQuizzes: number
}

const ParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

const ErrorSchema = Type.Object({
  error: Type.String(),
})

type DeleteResult
  = | { status: 'not_found' }
    | { status: 'blocked', error: string }
    | { status: 'deleted' }

export const adminArticleDeleteRoutes: FastifyPluginAsync
  = async (app) => {
    // 1. Архивирование: сохраняем UUID и историю.
    app.post<{ Params: { id: string } }>(
      '/articles/:id/archive',
      {
        schema: {
          params: ParamsSchema,
          response: {
            409: ErrorSchema,
          },
        },
      },
      async (request, reply) => {
        try {
          const result = await serializeContentWrite(
            async () => {
              const rows = await AppDataSource.query(
                `
                SELECT
                  id,
                  content_path AS "contentPath",
                  status
                FROM articles
                WHERE id = $1
                `,
                [request.params.id],
              ) as ArticleRow[]

              const article = rows[0]

              if (!article) {
                return { status: 'not_found' as const }
              }

              const file = await githubContentService.getFile(
                article.contentPath,
              )

              if (!file) {
                return { status: 'missing_file' as const }
              }

              const parsed = matter(file.content)

              if (parsed.data.id !== article.id) {
                return { status: 'invalid_file' as const }
              }

              if (parsed.data.status !== 'archived') {
                await githubContentService.saveFile(
                  article.contentPath,
                  matter.stringify(parsed.content, {
                    ...parsed.data,
                    status: 'archived',
                  }),
                  file.sha,
                )
              }

              let syncStatus:
                'synced' | 'pending_sync' = 'synced'

              try {
                await syncLocalContent()
              }
              catch (error) {
                app.log.error(
                  error,
                  'Article archive synchronization failed',
                )

                syncStatus = 'pending_sync'
              }

              return {
                status: 'archived' as const,
                syncStatus,
              }
            },
          )

          if (result.status === 'not_found') {
            return reply.code(404).send({
              error: 'Article not found',
            })
          }

          if (result.status === 'missing_file') {
            return reply.code(409).send({
              error: 'Markdown file is missing in GitHub',
            })
          }

          if (result.status === 'invalid_file') {
            return reply.code(409).send({
              error: 'Markdown UUID does not match article',
            })
          }

          return {
            archived: true,
            syncStatus: result.syncStatus,
          }
        }
        catch (error) {
          if (error instanceof GithubContentError) {
            return reply.code(error.status).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // 2. Полное удаление неиспользуемой статьи.
    app.delete<{ Params: { id: string } }>(
      '/articles/:id',
      {
        schema: {
          params: ParamsSchema,
        },
      },
      async (request, reply) => {
        try {
          const result = await serializeContentWrite(
            async () => {
              const outcome
                = await AppDataSource.transaction<DeleteResult>(
                  async (manager) => {
                    const rows = await manager.query(
                      `
                      SELECT
                        id,
                        content_path AS "contentPath",
                        status
                      FROM articles
                      WHERE id = $1
                      FOR UPDATE
                      `,
                      [request.params.id],
                    ) as ArticleRow[]

                    const article = rows[0]

                    if (!article) {
                      return { status: 'not_found' }
                    }

                    if (article.status === 'published') {
                      return {
                        status: 'blocked',
                        error: 'Archive article before deleting',
                      }
                    }

                    const counts = await manager.query(
                      `
                      SELECT
                        (
                          SELECT count(*)::int
                          FROM user_article_progress
                          WHERE article_id = $1
                        ) AS progress,

                        (
                          SELECT count(*)::int
                          FROM favorite_articles
                          WHERE article_id = $1
                        ) AS favorites,

                        (
                          SELECT count(*)::int
                          FROM article_quizzes
                          WHERE article_id = $1
                        ) AS "linkedQuizzes"
                      `,
                      [article.id],
                    ) as DependencyCounts[]

                    const dependencies = counts[0]!

                    if (
                      dependencies.progress > 0
                      || dependencies.favorites > 0
                      || dependencies.linkedQuizzes > 0
                    ) {
                      return {
                        status: 'blocked',
                        error:
                          'Article has progress, favorites or quiz links',
                      }
                    }

                    const file
                      = await githubContentService.getFile(
                        article.contentPath,
                      )

                    if (file) {
                      const parsed = matter(file.content)

                      if (parsed.data.id !== article.id) {
                        return {
                          status: 'blocked',
                          error: 'GitHub article UUID mismatch',
                        }
                      }

                      await githubContentService.deleteFile(
                        article.contentPath,
                        file.sha,
                      )
                    }

                    // При повторной попытке после сбоя
                    // GitHub-файл уже может отсутствовать.
                    await manager.query(
                      'DELETE FROM articles WHERE id = $1',
                      [article.id],
                    )

                    return { status: 'deleted' }
                  },
                )

              if (outcome.status !== 'deleted') {
                return outcome
              }

              let syncStatus:
                'synced' | 'pending_sync' = 'synced'

              try {
                await syncLocalContent()
              }
              catch (error) {
                app.log.error(
                  error,
                  'Article deletion synchronization failed',
                )

                syncStatus = 'pending_sync'
              }

              return {
                status: 'deleted' as const,
                syncStatus,
              }
            },
          )

          if (result.status === 'not_found') {
            return reply.code(404).send({
              error: 'Article not found',
            })
          }

          if (result.status === 'blocked') {
            return reply.code(409).send({
              error: result.error,
            })
          }

          return {
            deleted: true,
            syncStatus: result.syncStatus,
          }
        }
        catch (error: any) {
          if (error instanceof GithubContentError) {
            return reply.code(error.status).send({
              error: error.message,
            })
          }

          if ((error as { code?: string }).code === '23503') {
            return reply.code(409).send({
              error: 'Article is still referenced',
            })
          }

          throw error
        }
      },
    )
  }
