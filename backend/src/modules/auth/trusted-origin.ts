import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify'

import { env } from '../../config/env.js'

// eslint-disable-next-line ts/explicit-function-return-type
export async function requireTrustedOrigin(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const expectedOrigin = new URL(
    env.BETTER_AUTH_URL,
  ).origin

  if (request.headers.origin !== expectedOrigin) {
    return reply.code(403).send({
      error: 'Forbidden origin',
    })
  }
}
