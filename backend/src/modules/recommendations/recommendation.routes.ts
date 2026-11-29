import type { FastifyPluginAsync } from 'fastify'

import { getCurrentUser } from '../user/current-user.js'
import {
  RecommendationErrorSchema,
  RecommendationsResponseSchema,
} from './recommendation.schemas.js'

import { recommendationService } from './recommendation.service.js'

export const recommendationRoutes: FastifyPluginAsync
  = async (app) => {
    app.get(
      '/me/recommendations',
      {
        schema: {
          tags: ['Recommendations'],
          summary: 'Персональные учебные рекомендации',

          response: {
            200: RecommendationsResponseSchema,
            401: RecommendationErrorSchema,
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

        return recommendationService.getRecommendations(
          user.id,
        )
      },
    )
  }
