import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'

import { requireTrustedOrigin } from '../auth/trusted-origin.js'
import { getCurrentUser } from '../user/current-user.js'
import {
  FavoriteErrorSchema,
  FavoriteParamsSchema,
  FavoriteSavedSchema,
  FavoritesResponseSchema,
} from './favorites.schemas.js'

import { favoritesService } from './favorites.service.js'

type Params = Static<typeof FavoriteParamsSchema>

export const favoritesRoutes: FastifyPluginAsync
  = async (app) => {
    app.get(
      '/me/favorites',
      {
        schema: {
          tags: ['Favorites'],
          summary: 'Получить избранное пользователя',
          response: {
            200: FavoritesResponseSchema,
            401: FavoriteErrorSchema,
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

        return favoritesService.getFavorites(user.id)
      },
    )

    for (const kind of ['articles', 'quizzes'] as const) {
      const url = `/me/favorites/${kind}/:id`

      app.put<{ Params: Params }>(
        url,
        {
          preHandler: requireTrustedOrigin,
          schema: {
            tags: ['Favorites'],
            summary: `Добавить в избранное: ${kind}`,
            params: FavoriteParamsSchema,
            response: {
              200: FavoriteSavedSchema,
              401: FavoriteErrorSchema,
              403: FavoriteErrorSchema,
              404: FavoriteErrorSchema,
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

          const saved = kind === 'articles'
            ? await favoritesService.addArticle(
                user.id,
                request.params.id,
              )
            : await favoritesService.addQuiz(
                user.id,
                request.params.id,
              )

          if (!saved) {
            return reply.code(404).send({
              error: 'Material not found',
            })
          }

          return { favorited: true as const }
        },
      )

      app.delete<{ Params: Params }>(
        url,
        {
          preHandler: requireTrustedOrigin,
          schema: {
            tags: ['Favorites'],
            summary: `Удалить из избранного: ${kind}`,
            params: FavoriteParamsSchema,
            response: {
              401: FavoriteErrorSchema,
              403: FavoriteErrorSchema,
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

          if (kind === 'articles') {
            await favoritesService.removeArticle(
              user.id,
              request.params.id,
            )
          }
          else {
            await favoritesService.removeQuiz(
              user.id,
              request.params.id,
            )
          }

          return reply.code(204).send()
        },
      )
    }
  }
