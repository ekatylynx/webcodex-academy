import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify'
import process from 'node:process'

import { getCurrentSession } from '../auth/session.js'
import { requireTrustedOrigin } from '../auth/trusted-origin.js'

const adminIds = new Set(
  (process.env.ADMIN_AUTH_IDS ?? '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean),
)

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<undefined> {
  const session = await getCurrentSession(request)

  if (!session) {
    return reply.code(401).send({
      error: 'Unauthorized',
    })
  }

  if (!adminIds.has(session.user.id)) {
    return reply.code(403).send({
      error: 'Administrator access required',
    })
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return requireTrustedOrigin(request, reply)
  }
}
