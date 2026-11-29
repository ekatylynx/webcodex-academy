import type { FastifyRequest } from 'fastify'
import { fromNodeHeaders } from 'better-auth/node'

import { auth } from './auth.js'

/**
 * Возвращает подтверждённую сервером сессию.
 */
// eslint-disable-next-line ts/explicit-function-return-type
export async function getCurrentSession(
  request: FastifyRequest,
) {
  return auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  })
}
