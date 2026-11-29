import type { FastifyInstance, FastifyRequest } from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUI from '@fastify/swagger-ui'

import { fromNodeHeaders } from 'better-auth/node'

import Fastify from 'fastify'
import { env } from './config/env.js'
import { AppDataSource } from './db/data-source.js'
import { adminRoutes } from './modules/admin/admin.routes.js'
import { adminArticleRoutes } from './modules/admin/articles.admin.routes.js'
import { adminQuizRoutes } from './modules/admin/quizzes.admin.routes.js'
import { createAiRoutes } from './modules/ai/ai.routes.js'
import { auth } from './modules/auth/auth.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { userRoutes } from './modules/auth/user.routes.js'
import { catalogRoutes } from './modules/catalog/catalog.routes.js'
import { favoritesRoutes } from './modules/favorites/favorites.routes.js'
import { healthRoutes } from './modules/health/health.routes.js'
import { createPracticeRoutes } from './modules/practice/practice.routes.js'
import { createProfileRoutes } from './modules/profile/profile.routes.js'
import { progressRoutes } from './modules/progress/progress.routes.js'
import { attemptRoutes } from './modules/quizzes/attempt.routes.js'

import { quizRoutes } from './modules/quizzes/quiz.routes.js'
import { recommendationRoutes } from './modules/recommendations/recommendation.routes.js'
import { searchRoutes } from './modules/search/search.routes.js'

interface YandexIdentity {
  authSubject: string
  displayName: string | null
}

/** Better Auth user ID (not the UUID from our application users table). */
async function resolveAuthUserId(request: FastifyRequest): Promise<string | null> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  })

  return session?.user?.id ?? null
}

/** Provider account identity shared by onboarding and practical exercises. */
async function resolveYandexIdentity(
  request: FastifyRequest,
): Promise<YandexIdentity | null> {
  const headers = fromNodeHeaders(request.headers)
  const session = await auth.api.getSession({ headers })

  if (!session)
    return null

  const accounts = await auth.api.listUserAccounts({ headers })
  const account = accounts.find(
    item => item.providerId === 'yandex' && item.userId === session.user.id,
  )

  if (!account)
    return null

  return {
    authSubject: account.accountId,
    displayName: session.user.name?.trim() || null,
  }
}

/** Application users.id UUID, used as the owner of practical attempts. */
async function resolvePracticeUserId(request: FastifyRequest): Promise<string | null> {
  const identity = await resolveYandexIdentity(request)
  if (!identity)
    return null

  const rows = await AppDataSource.query(
    `SELECT id
     FROM users
     WHERE auth_provider = 'yandex' AND auth_subject = $1
     LIMIT 1`,
    [identity.authSubject],
  ) as Array<{ id: string }>

  return rows[0]?.id ?? null
}

async function registerInfrastructure(app: FastifyInstance): Promise<void> {
  await app.register(helmet)

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  })

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  })

  if (env.NODE_ENV !== 'production') {
    await app.register(swagger, {
      openapi: {
        info: { title: 'WebCodex API', version: '0.1.0' },
      },
    })

    await app.register(swaggerUI, { routePrefix: '/docs' })
  }
}

async function registerRoutes(app: FastifyInstance): Promise<void> {
  // Authentication must be registered before modules depending on it.
  await app.register(authRoutes, { prefix: '/api' })
  await app.register(createProfileRoutes(resolveYandexIdentity), { prefix: '/api' })
  await app.register(userRoutes, { prefix: '/api' })
  await app.register(createAiRoutes(resolveAuthUserId), { prefix: '/api' })

  // Public catalog and authenticated learning endpoints.
  await app.register(healthRoutes, { prefix: '/api' })
  await app.register(catalogRoutes, { prefix: '/api' })
  await app.register(progressRoutes, { prefix: '/api' })
  await app.register(favoritesRoutes, { prefix: '/api' })
  await app.register(quizRoutes, { prefix: '/api' })
  await app.register(attemptRoutes, { prefix: '/api' })
  await app.register(recommendationRoutes, { prefix: '/api' })
  await app.register(searchRoutes, { prefix: '/api' })

  // Administrative modules.
  await app.register(adminRoutes, { prefix: '/api/admin' })
  await app.register(adminArticleRoutes, { prefix: '/api/admin' })
  await app.register(adminQuizRoutes, { prefix: '/api/admin' })

  // Practice module requires the application users.id, not auth.user.id.
  await app.register(createPracticeRoutes(resolvePracticeUserId), { prefix: '/api' })
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'development' ? 'debug' : 'info' },
    bodyLimit: 1024 * 1024,
  })

  await registerInfrastructure(app)
  await registerRoutes(app)

  return app
}
