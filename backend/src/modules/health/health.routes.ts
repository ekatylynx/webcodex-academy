import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

const healthResponseSchema = Type.Object({
  status: Type.Literal('ok'),
})

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/health',
    {
      schema: {
        tags: ['System'],
        summary: 'Проверка состояния API',
        response: {
          200: healthResponseSchema,
        },
      },
    },
    async () => {
      return { status: 'ok' as const }
    },
  )
}
