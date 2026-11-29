import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'

import { requireTrustedOrigin } from '../auth/trusted-origin.js'
import { getCurrentUser } from '../user/current-user.js'

import { dashboardService } from './dashboard.service.js'

import {
  ArticleProgressSchema,
  DashboardSchema,
  ProgressErrorSchema,
  ProgressParamsSchema,
  ProgressSummarySchema,
} from './progress.schemas.js'
import { progressService } from './progress.service.js'

type ProgressParams = Static<typeof ProgressParamsSchema>

export const progressRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/me/articles/progress',
    {
      schema: {
        tags: ['Progress'],
        summary: 'Прогресс чтения пользователя',
        response: {
          200: {
            type: 'array',
            items: ArticleProgressSchema,
          },
          401: ProgressErrorSchema,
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

      return progressService.getProgress(user.id)
    },
  )

  app.put<{ Params: ProgressParams }>(
    '/me/articles/:articleId/complete',
    {
      preHandler: requireTrustedOrigin,
      schema: {
        tags: ['Progress'],
        summary: 'Завершить изучение статьи',
        params: ProgressParamsSchema,
        response: {
          200: ArticleProgressSchema,
          401: ProgressErrorSchema,
          404: ProgressErrorSchema,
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

      const result = await progressService.completeArticle(
        user.id,
        request.params.articleId,
      )

      if (!result) {
        return reply.code(404).send({
          error: 'Article not found',
        })
      }

      return result
    },
  )

  app.get(
    '/me/progress/summary',
    {
      schema: {
        tags: ['Progress'],
        summary: 'Сводная статистика обучения',
        response: {
          200: ProgressSummarySchema,
          401: ProgressErrorSchema,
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

      return progressService.getSummary(user.id)
    },
  )

  app.get(
    '/me/progress/dashboard',
    {
      schema: {
        tags: ['Progress'],
        summary: 'Полная статистика обучения',

        response: {
          200: DashboardSchema,
          401: ProgressErrorSchema,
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

      return dashboardService.getDashboard(user.id)
    },
  )
}
