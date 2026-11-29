import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { createHash } from 'node:crypto'
import process from 'node:process'
import rateLimit from '@fastify/rate-limit'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../db/data-source.js'
import { getGigaChatHttpError, GigaChatError, isGigaChatConfigured } from '../ai/providers/gigachat-client.js'
import { analyzeSubmittedTask, helpWithTask } from './gigachat-practice.js'
import { findTask, publicTask } from './task-registry.js'
import { validateSubmittedCss, verifyButtonStyles } from './verify-button-e2b.js'

/** IMPORTANT: must return APPLICATION users.id (UUID), not Better Auth user.id. */
type ResolveAppUserId = (request: FastifyRequest) => Promise<string | null>

const ParamsSchema = Type.Object({
  taskId: Type.String({ pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', maxLength: 80 }),
})
const CssFilesSchema = Type.Object({
  '/styles.css': Type.String({ minLength: 1, maxLength: 16_000 }),
}, { additionalProperties: false })
const SubmitSchema = Type.Object({
  version: Type.Integer({ minimum: 1 }),
  files: CssFilesSchema,
}, { additionalProperties: false })
const MessageSchema = Type.Object({
  role: Type.Union([Type.Literal('user'), Type.Literal('assistant')]),
  content: Type.String({ minLength: 1, maxLength: 2000 }),
}, { additionalProperties: false })
const HelpSchema = Type.Object({
  version: Type.Integer({ minimum: 1 }),
  files: CssFilesSchema,
  messages: Type.Array(MessageSchema, { minItems: 1, maxItems: 8 }),
}, { additionalProperties: false })

type Params = Static<typeof ParamsSchema>
type SubmitBody = Static<typeof SubmitSchema>
type HelpBody = Static<typeof HelpSchema>

interface IdRow { id: string }
interface CountRow { count: number }

function sameOrigin(request: FastifyRequest): boolean {
  const configuredOrigin = process.env.CORS_ORIGIN
  if (!configuredOrigin)
    return false
  try {
    return request.headers.origin === new URL(configuredOrigin).origin
  }
  catch { return false }
}

/**
 * Three important rules:
 * - Public task fields come ONLY from reviewed server-side files.
 * - Only /styles.css may be submitted in this MVP.
 * - Only trusted Playwright results, never a browser-provided score, are stored.
 */
export function createPracticeRoutes(
  resolveAppUserId: ResolveAppUserId,
): FastifyPluginAsync {
  return async (app) => {
    await app.register(rateLimit, { global: false })

    app.get<{ Params: Params }>(
      '/practice/tasks/:taskId',
      { schema: { params: ParamsSchema } },
      async (request, reply) => {
        const userId = await resolveAppUserId(request)
        if (!userId)
          return reply.code(401).send({ error: 'Требуется авторизация.' })
        const task = findTask(request.params.taskId)
        if (!task)
          return reply.code(404).send({ error: 'Задание не найдено.' })
        return publicTask(task)
      },
    )

    app.post<{ Params: Params, Body: SubmitBody }>(
      '/practice/tasks/:taskId/submit',
      {
        bodyLimit: 25_000,
        schema: { params: ParamsSchema, body: SubmitSchema },
        config: { rateLimit: { max: 3, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        if (!sameOrigin(request))
          return reply.code(403).send({ error: 'Неверный Origin запроса.' })
        const userId = await resolveAppUserId(request)
        if (!userId)
          return reply.code(401).send({ error: 'Требуется авторизация.' })
        const task = findTask(request.params.taskId)
        if (!task)
          return reply.code(404).send({ error: 'Задание не найдено.' })
        if (request.body.version !== task.version) {
          return reply.code(409).send({ error: 'Версия задания изменилась. Перезагрузите страницу.' })
        }
        const css = request.body.files['/styles.css']
        try {
          validateSubmittedCss(css)
        }
        catch (error) {
          return reply.code(400).send({ error: error instanceof Error ? error.message : 'Некорректный CSS.' })
        }

        // Basic per-account spending safeguard (not an atomic multi-request quota).
        const dailyCount = await AppDataSource.query(
          `SELECT COUNT(*)::int AS count FROM practical_attempts
           WHERE user_id = $1 AND submitted_at >= now() - interval '24 hours'`,
          [userId],
        ) as CountRow[]
        if ((dailyCount[0]?.count ?? 0) >= 20) {
          return reply.code(429).send({ error: 'Достигнут дневной лимит отправок на проверку.' })
        }

        const hints = await AppDataSource.query(
          `SELECT COUNT(*)::int AS count FROM practical_ai_events
           WHERE user_id = $1 AND task_id = $2`,
          [userId, task.id],
        ) as CountRow[]
        const codeSha256 = createHash('sha256').update(css).digest('hex')
        const created = await AppDataSource.query(
          `INSERT INTO practical_attempts
           (user_id, task_id, task_version, submitted_files, code_sha256, hints_used)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6)
           RETURNING id`,
          [userId, task.id, task.version, JSON.stringify({ '/styles.css': css }), codeSha256, hints[0]?.count ?? 0],
        ) as IdRow[]
        const attemptId = created[0]?.id
        if (!attemptId)
          throw new Error('Cannot create a practical attempt')

        let result
        try {
          result = await verifyButtonStyles(css)
          await AppDataSource.query(
            `UPDATE practical_attempts
             SET status = $1, checks = $2::jsonb, checked_at = now()
             WHERE id = $3 AND user_id = $4`,
            [result.passed ? 'passed' : 'failed', JSON.stringify(result.checks), attemptId, userId],
          )
        }
        catch (error) {
          request.log.error({ attemptId, message: error instanceof Error ? error.message : 'unknown' }, 'Isolated verification failed')
          await AppDataSource.query(
            `UPDATE practical_attempts
             SET status = 'error', checked_at = now(), ai_status = 'unavailable'
             WHERE id = $1 AND user_id = $2`,
            [attemptId, userId],
          )
          return reply.code(503).send({
            attemptId,
            error: 'Изолированная проверка недоступна. Зачёт не выставлен. Попробуйте позже.',
          })
        }

        // AI commentary is advisory and never changes the checked status.
        try {
          const report = await analyzeSubmittedTask(task, css, result)
          await AppDataSource.query(
            `UPDATE practical_attempts
             SET ai_report = $1, ai_status = 'ready'
             WHERE id = $2 AND user_id = $3`,
            [report, attemptId, userId],
          )
          return { attemptId, status: result.passed ? 'passed' : 'failed', checks: result.checks, aiStatus: 'ready', aiReport: report }
        }
        catch (error) {
          request.log.warn({ attemptId, stage: error instanceof GigaChatError ? error.stage : 'unknown', providerStatus: error instanceof GigaChatError ? error.providerStatus : null, transportCode: error instanceof GigaChatError ? error.transportCode : null }, 'GigaChat feedback unavailable')
          await AppDataSource.query(
            `UPDATE practical_attempts SET ai_status = 'unavailable'
             WHERE id = $1 AND user_id = $2`,
            [attemptId, userId],
          )
          return { attemptId, status: result.passed ? 'passed' : 'failed', checks: result.checks, aiStatus: 'unavailable', aiReport: null }
        }
      },
    )

    app.post<{ Params: Params, Body: HelpBody }>(
      '/practice/tasks/:taskId/ai/help',
      {
        bodyLimit: 25_000,
        schema: { params: ParamsSchema, body: HelpSchema },
        config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
      },
      async (request, reply) => {
        if (!sameOrigin(request))
          return reply.code(403).send({ error: 'Неверный Origin запроса.' })
        const userId = await resolveAppUserId(request)
        if (!userId)
          return reply.code(401).send({ error: 'Требуется авторизация.' })
        const task = findTask(request.params.taskId)
        if (!task)
          return reply.code(404).send({ error: 'Задание не найдено.' })
        if (request.body.version !== task.version) {
          return reply.code(409).send({ error: 'Версия задания изменилась.' })
        }
        if (request.body.messages.at(-1)?.role !== 'user') {
          return reply.code(400).send({ error: 'Последнее сообщение должно быть от пользователя.' })
        }
        const css = request.body.files['/styles.css']
        if (css.length > 12_000) {
          return reply.code(413).send({ error: 'Слишком большой фрагмент кода для ИИ.' })
        }
        if (!isGigaChatConfigured()) {
          return reply.code(503).send({ error: 'ИИ-провайдер не настроен.' })
        }
        const usageRows = await AppDataSource.query(
          `SELECT COUNT(*)::int AS count FROM practical_ai_events
           WHERE user_id = $1 AND created_at >= now() - interval '24 hours'`,
          [userId],
        ) as CountRow[]
        if ((usageRows[0]?.count ?? 0) >= 40) {
          return reply.code(429).send({ error: 'Достигнут дневной лимит подсказок.' })
        }
        await AppDataSource.query(
          `INSERT INTO practical_ai_events(user_id, task_id, task_version)
           VALUES ($1, $2, $3)`,
          [userId, task.id, task.version],
        )
        try {
          const answer = await helpWithTask(task, css, request.body.messages)
          return { answer }
        }
        catch (error) {
          const failure = getGigaChatHttpError(error)
          request.log.error({ stage: error instanceof GigaChatError ? error.stage : 'unknown', providerStatus: error instanceof GigaChatError ? error.providerStatus : null, transportCode: error instanceof GigaChatError ? error.transportCode : null }, 'Practice GigaChat request failed')
          return reply.code(failure.status).send({ error: failure.error })
        }
      },
    )

    app.get(
      '/practice/report',
      async (request, reply) => {
        const userId = await resolveAppUserId(request)
        if (!userId)
          return reply.code(401).send({ error: 'Требуется авторизация.' })
        const summary = await AppDataSource.query(
          `SELECT COUNT(DISTINCT task_id)::int AS "passedTasks"
           FROM practical_attempts WHERE user_id = $1 AND status = 'passed'`,
          [userId],
        ) as Array<{ passedTasks: number }>
        const attempts = await AppDataSource.query(
          `SELECT id, task_id AS "taskId", task_version AS "version",
                  status, submitted_files AS "submittedFiles", checks,
                  code_sha256 AS "codeSha256", hints_used AS "hintsUsed",
                  ai_report AS "aiReport", ai_status AS "aiStatus",
                  submitted_at AS "submittedAt", checked_at AS "checkedAt"
           FROM practical_attempts WHERE user_id = $1
           ORDER BY submitted_at DESC LIMIT 50`,
          [userId],
        )
        return { passedTasks: summary[0]?.passedTasks ?? 0, attempts }
      },
    )
  }
}
