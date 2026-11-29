import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import process from 'node:process'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../db/data-source.js'

const GradeSchema = Type.Union([
  Type.Literal('no_experience'),
  Type.Literal('beginner'),
  Type.Literal('middle'),
  Type.Literal('senior'),
])

const SpecializationSchema = Type.Union([
  Type.Literal('undecided'),
  Type.Literal('frontend'),
  Type.Literal('backend'),
  Type.Literal('fullstack'),
])

const OnboardingBodySchema = Type.Object({
  grade: GradeSchema,
  specialization: SpecializationSchema,
}, { additionalProperties: false })

type OnboardingBody = Static<typeof OnboardingBodySchema>
type Grade = Static<typeof GradeSchema>
type Specialization = Static<typeof SpecializationSchema>

/** The verified OAuth identity must be obtained on the server, never from a request body. */
export interface ProfileIdentity {
  authSubject: string
  displayName: string | null
}

export type ResolveProfileIdentity = (
  request: FastifyRequest,
) => Promise<ProfileIdentity | null>

interface ProfileRow {
  id: string
  grade: Grade | null
  specialization: Specialization | null
  completedAt: Date | string | null
}

interface ProfileResponse {
  id: string
  grade: Grade | null
  specialization: Specialization | null
  isComplete: boolean
  completedAt: string | null
}

function toResponse(row: ProfileRow): ProfileResponse {
  return {
    id: row.id,
    grade: row.grade,
    specialization: row.specialization,
    isComplete: row.completedAt !== null,
    completedAt: row.completedAt instanceof Date
      ? row.completedAt.toISOString()
      : row.completedAt,
  }
}

async function ensureApplicationUser(
  identity: ProfileIdentity,
): Promise<void> {
  // Do not replace an existing users.id: progress, favorites and attempts refer to it.
  await AppDataSource.query(
    `
    INSERT INTO users (auth_provider, auth_subject, display_name)
    VALUES ('yandex', $1, $2)
    ON CONFLICT (auth_provider, auth_subject) DO NOTHING
    `,
    [identity.authSubject, identity.displayName],
  )
}

async function readProfile(authSubject: string): Promise<ProfileResponse> {
  const rows = await AppDataSource.query(
    `
    SELECT
      id,
      self_assessed_grade AS "grade",
      web_specialization AS "specialization",
      onboarding_completed_at AS "completedAt"
    FROM users
    WHERE auth_provider = 'yandex' AND auth_subject = $1
    LIMIT 1
    `,
    [authSubject],
  ) as ProfileRow[]

  if (!rows[0]) {
    throw new Error('Application profile provisioning failed')
  }

  return toResponse(rows[0])
}

/**
 * Register at prefix '/api'.
 * GET /api/me/profile: read or provision a blank application user.
 * POST /api/me/onboarding: write initial self-assessment exactly once.
 *
 * Pass a resolver based on an authenticated Better Auth Yandex account.
 */
export function createProfileRoutes(
  resolveIdentity: ResolveProfileIdentity,
): FastifyPluginAsync {
  return async (app) => {
    app.get('/me/profile', async (request, reply) => {
      reply.header('Cache-Control', 'private, no-store')

      const identity = await resolveIdentity(request)
      if (!identity) {
        return reply.code(401).send({ error: 'Необходимо войти через Яндекс.' })
      }

      await ensureApplicationUser(identity)
      return readProfile(identity.authSubject)
    })

    app.post<{ Body: OnboardingBody }>(
      '/me/onboarding',
      {
        schema: { body: OnboardingBodySchema },
        bodyLimit: 2048,
      },
      async (request, reply) => {
        reply.header('Cache-Control', 'private, no-store')

        const identity = await resolveIdentity(request)
        if (!identity) {
          return reply.code(401).send({ error: 'Необходимо войти через Яндекс.' })
        }

        // A cookie-authenticated POST needs a CSRF boundary.
        // Example: CORS_ORIGIN=http://localhost:5173
        const allowedOrigin = process.env.CORS_ORIGIN
        if (!allowedOrigin) {
          request.log.error('CORS_ORIGIN is missing')
          return reply.code(503).send({ error: 'Не настроен адрес frontend.' })
        }

        if (request.headers.origin !== new URL(allowedOrigin).origin) {
          return reply.code(403).send({ error: 'Недопустимый Origin запроса.' })
        }

        await ensureApplicationUser(identity)

        const { grade, specialization } = request.body

        const rows = await AppDataSource.query(
          `
          UPDATE users
          SET
            self_assessed_grade = $2,
            web_specialization = $3,
            onboarding_completed_at = now(),
            updated_at = now()
          WHERE auth_provider = 'yandex'
            AND auth_subject = $1
            AND onboarding_completed_at IS NULL
          RETURNING
            id,
            self_assessed_grade AS "grade",
            web_specialization AS "specialization",
            onboarding_completed_at AS "completedAt"
          `,
          [identity.authSubject, grade, specialization],
        ) as ProfileRow[]

        if (rows[0]) {
          return toResponse(rows[0])
        }

        // Idempotent retry of the same POST is safe, even after a lost response.
        const current = await readProfile(identity.authSubject)
        if (current.grade === grade && current.specialization === specialization) {
          return current
        }

        return reply.code(409).send({
          error: 'Первоначальная анкета уже заполнена. Повторная запись запрещена.',
        })
      },
    )
  }
}
