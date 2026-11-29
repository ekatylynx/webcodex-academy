import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { getCurrentSession } from './session.js'

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/me',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Получить текущего пользователя',

        response: {
          200: Type.Object({
            id: Type.String(),
            name: Type.String(),
            email: Type.String(),
          }),

          401: Type.Object({
            error: Type.String(),
          }),
        },
      },
    },
    async (request, reply) => {
      const session = await getCurrentSession(request)

      if (!session) {
        return reply.code(401).send({
          error: 'Unauthorized',
        })
      }

      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
      }
    },
  )
}
