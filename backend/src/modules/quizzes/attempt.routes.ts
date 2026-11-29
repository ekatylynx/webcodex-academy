import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { requireTrustedOrigin } from '../auth/trusted-origin.js'
import { getCurrentUser } from '../user/current-user.js'

import {
  AttemptErrorSchema,
  AttemptHistoryItemSchema,
  AttemptParamsSchema,
  AttemptResultSchema,
  CreatedAttemptSchema,
  SubmitAttemptBodySchema,
  SubmittedAttemptSchema,
} from './attempt.schemas.js'

import {
  AttemptRequestError,
  attemptService,
} from './attempt.service.js'

import { QuizDetailsSchema } from './quiz.schemas.js'

type Params = Static<typeof AttemptParamsSchema>
type SubmitBody = Static<typeof SubmitAttemptBodySchema>

export const attemptRoutes: FastifyPluginAsync
  = async (app) => {
    // 1. Создать попытку.
    app.post<{ Params: Params }>(
      '/quizzes/:id/attempts',
      {
        preHandler: requireTrustedOrigin,
        schema: {
          tags: ['Quiz Attempts'],
          summary: 'Начать новую попытку',
          params: AttemptParamsSchema,
          response: {
            201: CreatedAttemptSchema,
            400: AttemptErrorSchema,
            401: AttemptErrorSchema,
            403: AttemptErrorSchema,
            404: AttemptErrorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await getCurrentUser(request)

        if (!user) {
          return reply.code(401).send({
            error: 'Unauthorized',
          })
        }

        try {
          const attempt = await attemptService.startAttempt(
            user.id,
            request.params.id,
          )

          return reply.code(201).send(attempt)
        }
        catch (error) {
          if (error instanceof AttemptRequestError) {
            return reply.code(error.statusCode).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // 2. Получить вопросы закреплённой версии.
    app.get<{ Params: Params }>(
      '/attempts/:id/questions',
      {
        schema: {
          tags: ['Quiz Attempts'],
          summary: 'Получить вопросы текущей попытки',
          params: AttemptParamsSchema,
          response: {
            200: QuizDetailsSchema,
            401: AttemptErrorSchema,
            404: AttemptErrorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await getCurrentUser(request)

        if (!user) {
          return reply.code(401).send({
            error: 'Unauthorized',
          })
        }

        try {
          return await attemptService.getAttemptQuestions(
            user.id,
            request.params.id,
          )
        }
        catch (error) {
          if (error instanceof AttemptRequestError) {
            return reply.code(error.statusCode).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // 3. Отправить ответы.
    app.post<{ Params: Params, Body: SubmitBody }>(
      '/attempts/:id/submit',
      {
        preHandler: requireTrustedOrigin,
        schema: {
          tags: ['Quiz Attempts'],
          summary: 'Завершить попытку и проверить ответы',
          params: AttemptParamsSchema,
          body: SubmitAttemptBodySchema,
          response: {
            200: SubmittedAttemptSchema,
            401: AttemptErrorSchema,
            403: AttemptErrorSchema,
            404: AttemptErrorSchema,
            409: AttemptErrorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await getCurrentUser(request)

        if (!user) {
          return reply.code(401).send({
            error: 'Unauthorized',
          })
        }

        try {
          return await attemptService.submitAttempt(
            user.id,
            request.params.id,
            request.body,
          )
        }
        catch (error) {
          if (error instanceof AttemptRequestError) {
            return reply.code(error.statusCode).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )

    // 4. История попыток.
    app.get(
      '/me/quiz-attempts',
      {
        schema: {
          tags: ['Quiz Attempts'],
          summary: 'История попыток пользователя',
          response: {
            200: Type.Array(AttemptHistoryItemSchema),
            401: AttemptErrorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await getCurrentUser(request)

        if (!user) {
          return reply.code(401).send({
            error: 'Unauthorized',
          })
        }

        return attemptService.getHistory(user.id)
      },
    )

    // 5. Подробный результат завершённой попытки.
    app.get<{ Params: Params }>(
      '/attempts/:id',
      {
        schema: {
          tags: ['Quiz Attempts'],
          summary: 'Результат завершённой попытки',
          params: AttemptParamsSchema,
          response: {
            200: AttemptResultSchema,
            401: AttemptErrorSchema,
            404: AttemptErrorSchema,
            409: AttemptErrorSchema,
          },
        },
      },
      async (request, reply) => {
        const user = await getCurrentUser(request)

        if (!user) {
          return reply.code(401).send({
            error: 'Unauthorized',
          })
        }

        try {
          return await attemptService.getResult(
            user.id,
            request.params.id,
          )
        }
        catch (error) {
          if (error instanceof AttemptRequestError) {
            return reply.code(error.statusCode).send({
              error: error.message,
            })
          }

          throw error
        }
      },
    )
  }
