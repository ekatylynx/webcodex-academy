import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../../db/data-source.js'

const ParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

interface QuizRow {
  id: string
  status: 'draft' | 'published' | 'archived'
}

interface VersionRow {
  id: string
}

interface QuestionRow {
  questionVersionId: string
  questionId: string
}

interface CountRow {
  count: number
}

interface SharedRow {
  shared: boolean
}

type DeleteResult
  = | { status: 'deleted' }
    | { status: 'not_found' }
    | { status: 'blocked', error: string }

export const adminQuizDeleteRoutes: FastifyPluginAsync
  = async (app) => {
    // 1. Архивирование без удаления истории.
    app.post<{ Params: { id: string } }>(
      '/quizzes/:id/archive',
      {
        schema: {
          params: ParamsSchema,
        },
      },
      async (request, reply) => {
        const rows = await AppDataSource.query(
          `
          UPDATE quizzes
          SET
            status = 'archived',
            updated_at = now()
          WHERE id = $1
          RETURNING id
          `,
          [request.params.id],
        ) as [Array<{ id: string }>, number]

        // TypeORM для UPDATE возвращает [rows, affected].
        if (!rows[0]?.length) {
          return reply.code(404).send({
            error: 'Quiz not found',
          })
        }

        return { archived: true }
      },
    )

    // 2. Полное удаление неиспользуемого теста.
    app.delete<{ Params: { id: string } }>(
      '/quizzes/:id',
      {
        schema: {
          params: ParamsSchema,
        },
      },
      async (request, reply) => {
        const quizId = request.params.id

        let result: DeleteResult

        try {
          result = await AppDataSource.transaction(
            async (manager): Promise<DeleteResult> => {
              // Блокируем логический тест.
              const quizRows = await manager.query(
                `
                SELECT id, status
                FROM quizzes
                WHERE id = $1
                FOR UPDATE
                `,
                [quizId],
              ) as QuizRow[]

              const quiz = quizRows[0]

              if (!quiz) {
                return { status: 'not_found' }
              }

              // Опубликованный тест нужно сперва
              // убрать из публичного каталога.
              if (quiz.status === 'published') {
                return {
                  status: 'blocked',
                  error: 'Archive quiz before deleting',
                }
              }

              // Блокируем версии, чтобы не появились
              // новые попытки во время очистки.
              const versions = await manager.query(
                `
                SELECT id
                FROM quiz_versions
                WHERE quiz_id = $1
                FOR UPDATE
                `,
                [quizId],
              ) as VersionRow[]

              const versionIds = versions.map(
                version => version.id,
              )

              // Проверяем ВСЕ попытки, в том числе
              // in_progress и abandoned.
              const attempts = await manager.query(
                `
                SELECT count(*)::int AS count
                FROM quiz_attempts
                WHERE quiz_version_id = ANY($1::uuid[])
                `,
                [versionIds],
              ) as CountRow[]

              if ((attempts[0]?.count ?? 0) > 0) {
                return {
                  status: 'blocked',
                  error:
                    'Quiz has user attempts. Archive it instead.',
                }
              }

              const favorites = await manager.query(
                `
                SELECT count(*)::int AS count
                FROM favorite_quizzes
                WHERE quiz_id = $1
                `,
                [quizId],
              ) as CountRow[]

              if ((favorites[0]?.count ?? 0) > 0) {
                return {
                  status: 'blocked',
                  error:
                    'Quiz is in user favorites. Archive it instead.',
                }
              }

              // Сохраняем все связанные версии вопросов.
              const questionRows = await manager.query(
                `
                SELECT DISTINCT
                  qvq.question_version_id AS "questionVersionId",
                  qv.question_id AS "questionId"
                FROM quiz_version_questions qvq

                JOIN question_versions qv
                  ON qv.id = qvq.question_version_id

                WHERE qvq.quiz_version_id = ANY($1::uuid[])
                `,
                [versionIds],
              ) as QuestionRow[]

              const questionVersionIds
                = questionRows.map(row => row.questionVersionId)

              const questionIds = [
                ...new Set(
                  questionRows.map(row => row.questionId),
                ),
              ]

              // Блокируем используемые снимки вопросов.
              // Это мешает параллельно привязать их
              // к другому тесту во время удаления.
              await manager.query(
                `
                SELECT id
                FROM question_versions
                WHERE id = ANY($1::uuid[])
                FOR UPDATE
                `,
                [questionVersionIds],
              )

              // Запрещаем удаление общих версий вопросов.
              const sharedRows = await manager.query(
                `
                SELECT EXISTS (
                  SELECT 1
                  FROM quiz_version_questions qvq

                  JOIN quiz_versions v
                    ON v.id = qvq.quiz_version_id

                  WHERE qvq.question_version_id =
                    ANY($1::uuid[])
                    AND v.quiz_id <> $2
                ) AS shared
                `,
                [questionVersionIds, quizId],
              ) as SharedRow[]

              if (sharedRows[0]?.shared) {
                return {
                  status: 'blocked',
                  error:
                    'Some questions are shared with other quizzes',
                }
              }

              // Включаем разрешение на удаление снимков
              // исключительно до конца транзакции.
              await manager.query(
                `
                SELECT set_config(
                  'academy.allow_unused_quiz_purge',
                  'on',
                  true
                )
                `,
              )

              // Удаляем связи теста со статьями.
              await manager.query(
                `
                DELETE FROM article_quizzes
                WHERE quiz_id = $1
                `,
                [quizId],
              )

              // Варианты ответов выбранных версий.
              await manager.query(
                `
                DELETE FROM answer_option_versions
                WHERE question_version_id =
                  ANY($1::uuid[])
                `,
                [questionVersionIds],
              )

              // Привязки вопросов к версиям теста.
              await manager.query(
                `
                DELETE FROM quiz_version_questions
                WHERE quiz_version_id = ANY($1::uuid[])
                `,
                [versionIds],
              )

              // Сами версии вопросов.
              await manager.query(
                `
                DELETE FROM question_versions
                WHERE id = ANY($1::uuid[])
                `,
                [questionVersionIds],
              )

              // Удаляем логический вопрос, только если
              // у него больше не осталось других версий.
              await manager.query(
                `
                DELETE FROM questions q
                WHERE q.id = ANY($1::uuid[])
                  AND NOT EXISTS (
                    SELECT 1
                    FROM question_versions qv
                    WHERE qv.question_id = q.id
                  )
                `,
                [questionIds],
              )

              // Версии теста.
              await manager.query(
                `
                DELETE FROM quiz_versions
                WHERE quiz_id = $1
                `,
                [quizId],
              )

              // Логический тест.
              await manager.query(
                `
                DELETE FROM quizzes
                WHERE id = $1
                `,
                [quizId],
              )

              return { status: 'deleted' }
            },
          )
        }
        catch (error) {
          if ((error as { code?: string }).code === '23503') {
            return reply.code(409).send({
              error: 'Quiz still has database references',
            })
          }

          throw error
        }

        if (result.status === 'not_found') {
          return reply.code(404).send({
            error: 'Quiz not found',
          })
        }

        if (result.status === 'blocked') {
          return reply.code(409).send({
            error: result.error,
          })
        }

        return { deleted: true }
      },
    )
  }
