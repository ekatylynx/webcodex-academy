import type { FastifyReply, FastifyRequest } from 'fastify'

import type { ResolveProfileIdentity } from './profile.routes.js'
import { AppDataSource } from '../../db/data-source.js'

interface CompletionRow {
  complete: boolean
}

/**
 * Use as preHandler for personalized domain endpoints (progress, attempts, AI, etc.).
 * Do NOT apply to OAuth callbacks, profile endpoints, or public catalog/search.
 * Existing authorization checks must remain in place.
 */
export function createRequireCompletedProfile(
  resolveIdentity: ResolveProfileIdentity,
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const identity = await resolveIdentity(request)
    if (!identity) {
      return reply.code(401).send({ error: 'Необходимо войти в аккаунт.' })
    }

    const rows = await AppDataSource.query(
      `
      SELECT (onboarding_completed_at IS NOT NULL) AS complete
      FROM users
      WHERE auth_provider = 'yandex' AND auth_subject = $1
      LIMIT 1
      `,
      [identity.authSubject],
    ) as CompletionRow[]

    if (!rows[0]?.complete) {
      return reply.code(428).send({
        code: 'ONBOARDING_REQUIRED',
        error: 'Сначала заполните профиль.',
      })
    }
  }
}
