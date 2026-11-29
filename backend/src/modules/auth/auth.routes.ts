import type { FastifyPluginAsync } from 'fastify'
import { fromNodeHeaders } from 'better-auth/node'
import { env } from '../../config/env.js'
import { auth } from './auth.js'

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.route({
    method: ['GET', 'POST'],
    url: '/auth/*',

    async handler(request, reply) {
      const url = new URL(
        request.url,
        env.BETTER_AUTH_URL,
      )

      const headers = fromNodeHeaders(request.headers)

      const authRequest = new Request(url, {
        method: request.method,
        headers,
        ...(request.method !== 'GET'
          ? {
              body: JSON.stringify(request.body ?? {}),
            }
          : {}),
      })

      const response = await auth.handler(authRequest)

      reply.status(response.status)

      response.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'set-cookie') {
          reply.header(key, value)
        }
      })

      const cookies = response.headers.getSetCookie()

      if (cookies.length > 0) {
        reply.header('set-cookie', cookies)
      }

      const body = await response.text()

      return reply.send(body || null)
    },
  })
}
