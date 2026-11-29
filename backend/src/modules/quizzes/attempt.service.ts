import type { Static } from '@sinclair/typebox'

import type { SubmitAttemptBodySchema } from './attempt.schemas.js'
import type { AttemptStatus } from './entities/quiz-attempt.entity.js'
import type { QuizDetailsSchema } from './quiz.schemas.js'

import { AppDataSource } from '../../db/data-source.js'

type SubmitBody = Static<typeof SubmitAttemptBodySchema>

interface HistoryRow {
  id: string
  quizId: string
  quizTitle: string
  quizVersionId: string
  versionNumber: number
  status: AttemptStatus
  score: string | null
  maxScore: string | null
  scorePercent: string | null
  isPassed: boolean | null
  startedAt: Date
  completedAt: Date | null
}

function toHistoryDto(row: HistoryRow): {
  id: string
  quizId: string
  quizTitle: string
  quizVersionId: string
  versionNumber: number
  status: AttemptStatus
  score: number | null
  maxScore: number | null
  scorePercent: number | null
  isPassed: boolean | null
  startedAt: string
  completedAt: string | null
} {
  return {
    id: row.id,
    quizId: row.quizId,
    quizTitle: row.quizTitle,
    quizVersionId: row.quizVersionId,
    versionNumber: row.versionNumber,
    status: row.status,
    score: row.score === null ? null : Number(row.score),
    maxScore:
      row.maxScore === null ? null : Number(row.maxScore),
    scorePercent:
      row.scorePercent === null
        ? null
        : Number(row.scorePercent),
    isPassed: row.isPassed,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
  }
}

type QuestionType
  = | 'single_choice'
    | 'multiple_choice'
    | 'true_false'

interface QuestionRow {
  questionVersionId: string
  type: QuestionType
  points: string
}

interface OptionRow {
  id: string
  questionVersionId: string
  isCorrect: boolean
}

interface LockedAttempt {
  quizVersionId: string
  status: string
  passingScore: string
}

export class AttemptRequestError extends Error {
  constructor(
    public readonly statusCode: 400 | 404 | 409,
    message: string,
  ) {
    super(message)
    this.name = 'AttemptRequestError'
  }
}

/**
 * Конвертирует decimal(10,2) в целое количество сотых.
 * Например: "1.50" → 150.
 */
function toCents(value: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error('Invalid decimal value')
  }

  const [whole, fraction = ''] = value.split('.')

  const cents
    = Number(whole) * 100
      + Number(fraction.padEnd(2, '0'))

  if (!Number.isSafeInteger(cents)) {
    throw new TypeError('Decimal value is too large')
  }

  return cents
}

function fromCents(cents: number): string {
  const whole = Math.floor(cents / 100)
  const fraction = String(cents % 100).padStart(2, '0')

  return `${whole}.${fraction}`
}

export class AttemptService {
  /**
   * Создаёт попытку для последней версии
   * опубликованного теста.
   */
  async startAttempt(userId: string, quizId: string): Promise<{
    id: string
    quizId: string
    quizVersionId: string
    status: 'in_progress'
    startedAt: string
  }> {
    const rows = await AppDataSource.query(
      `
      INSERT INTO quiz_attempts (
        user_id,
        quiz_version_id
      )
      SELECT
        $1,
        version.id
      FROM quizzes quiz

      JOIN LATERAL (
        SELECT id
        FROM quiz_versions
        WHERE quiz_id = quiz.id
        ORDER BY version_number DESC
        LIMIT 1
      ) version ON true

      WHERE quiz.id = $2
        AND quiz.status = 'published'

        AND EXISTS (
          SELECT 1
          FROM quiz_version_questions qvq
          WHERE qvq.quiz_version_id = version.id
        )

      RETURNING
        id,
        quiz_version_id AS "quizVersionId",
        started_at AS "startedAt"
      `,
      [userId, quizId],
    ) as Array<{
      id: string
      quizVersionId: string
      startedAt: Date
    }>

    const attempt = rows[0]

    if (!attempt) {
      throw new AttemptRequestError(
        404,
        'Published quiz not found',
      )
    }

    return {
      id: attempt.id,
      quizId,
      quizVersionId: attempt.quizVersionId,
      status: 'in_progress' as const,
      startedAt: attempt.startedAt.toISOString(),
    }
  }

  /**
   * Проверяет ответы и атомарно завершает попытку.
   */
  async submitAttempt(
    userId: string,
    attemptId: string,
    body: SubmitBody,
  ): Promise<{
    id: string
    score: number
    maxScore: number
    scorePercent: number
    isPassed: boolean
    completedAt: string
  }> {
    return AppDataSource.transaction(async (manager) => {
      // 1. Блокируем попытку, принадлежащую пользователю.
      const locked = await manager.query(
        `
        SELECT
          a.quiz_version_id AS "quizVersionId",
          a.status,
          v.passing_score::text AS "passingScore"
        FROM quiz_attempts a
        JOIN quiz_versions v
          ON v.id = a.quiz_version_id
        WHERE a.id = $1
          AND a.user_id = $2
        FOR UPDATE OF a
        `,
        [attemptId, userId],
      ) as LockedAttempt[]

      const attempt = locked[0]

      if (!attempt) {
        throw new AttemptRequestError(
          404,
          'Attempt not found',
        )
      }

      if (attempt.status !== 'in_progress') {
        throw new AttemptRequestError(
          409,
          'Attempt is already finished',
        )
      }

      // 2. Получаем вопросы фиксированной версии.
      const questions = await manager.query(
        `
        SELECT
          qvq.question_version_id AS "questionVersionId",
          qv.question_type AS type,
          qvq.points::text AS points
        FROM quiz_version_questions qvq
        JOIN question_versions qv
          ON qv.id = qvq.question_version_id
        WHERE qvq.quiz_version_id = $1
        ORDER BY qvq.position
        `,
        [attempt.quizVersionId],
      ) as QuestionRow[]

      if (questions.length === 0) {
        throw new Error('Quiz version has no questions')
      }

      if (questions.length > 100) {
        throw new Error('Quiz exceeds submission limit')
      }

      const questionIds = questions.map(
        q => q.questionVersionId,
      )

      // 3. Получаем правильные варианты с сервера.
      const options = await manager.query(
        `
        SELECT
          id,
          question_version_id AS "questionVersionId",
          is_correct AS "isCorrect"
        FROM answer_option_versions
        WHERE question_version_id = ANY($1::uuid[])
        ORDER BY position
        `,
        [questionIds],
      ) as OptionRow[]

      // 4. Проверяем состав присланных ответов.
      const answers = new Map(
        body.answers.map(answer => [
          answer.questionVersionId,
          answer.optionIds,
        ]),
      )

      if (
        answers.size !== body.answers.length
        || answers.size !== questions.length
        || questions.some(
          q => !answers.has(q.questionVersionId),
        )
      ) {
        throw new AttemptRequestError(
          400,
          'Provide one answer for each question',
        )
      }

      let scoreCents = 0
      let maxCents = 0

      const graded: Array<{
        questionVersionId: string
        optionIds: string[]
        isCorrect: boolean
        awardedCents: number
      }> = []

      // 5. Проверяем каждый вопрос.
      for (const question of questions) {
        const selected = answers.get(
          question.questionVersionId,
        )!

        const available = options.filter(
          option =>
            option.questionVersionId
            === question.questionVersionId,
        )

        const availableIds = new Set(
          available.map(option => option.id),
        )

        const correctIds = new Set(
          available
            .filter(option => option.isCorrect)
            .map(option => option.id),
        )

        const selectedIds = new Set(selected)

        // Повторно проверяем дубли и принадлежность.
        if (
          selectedIds.size !== selected.length
          || selected.some(id => !availableIds.has(id))
        ) {
          throw new AttemptRequestError(
            400,
            'Invalid answer options',
          )
        }

        if (
          question.type !== 'multiple_choice'
          && selected.length > 1
        ) {
          throw new AttemptRequestError(
            400,
            'Only one option is allowed',
          )
        }

        // Контроль целостности опубликованного вопроса.
        const validQuestion
          = question.type === 'multiple_choice'
            ? available.length >= 2 && correctIds.size >= 2
            : question.type === 'true_false'
              ? available.length === 2 && correctIds.size === 1
              : available.length >= 2 && correctIds.size === 1

        if (!validQuestion) {
          throw new Error('Invalid published question')
        }

        const isCorrect
          = selectedIds.size > 0
            && selectedIds.size === correctIds.size
            && [...selectedIds].every(id =>
              correctIds.has(id),
            )

        const pointsCents = toCents(question.points)
        const awardedCents = isCorrect ? pointsCents : 0

        maxCents += pointsCents
        scoreCents += awardedCents

        graded.push({
          questionVersionId: question.questionVersionId,
          optionIds: selected,
          isCorrect,
          awardedCents,
        })
      }

      if (
        maxCents <= 0
        || !Number.isSafeInteger(maxCents)
        || maxCents > 9_999_999_999
      ) {
        throw new Error('Invalid quiz maximum score')
      }

      // 6. Считаем процент и прохождение.
      const scorePercent
        = Math.round((scoreCents * 10_000) / maxCents) / 100

      const passingHundredths = toCents(
        attempt.passingScore,
      )

      // Сравниваем без округления процента.
      const isPassed
        = scoreCents * 10_000
          >= maxCents * passingHundredths

      // 7. Сохраняем ответы.
      for (const answer of graded) {
        const saved = await manager.query(
          `
          INSERT INTO attempt_answers (
            attempt_id,
            quiz_version_id,
            question_version_id,
            is_correct,
            awarded_points
          )
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id
          `,
          [
            attemptId,
            attempt.quizVersionId,
            answer.questionVersionId,
            answer.isCorrect,
            fromCents(answer.awardedCents),
          ],
        ) as Array<{ id: string }>

        const answerId = saved[0]?.id

        if (!answerId) {
          throw new Error('Failed to save answer')
        }

        if (answer.optionIds.length > 0) {
          await manager.query(
            `
            INSERT INTO attempt_answer_options (
              attempt_answer_id,
              question_version_id,
              answer_option_version_id
            )
            SELECT
              $1,
              $2,
              option_id
            FROM unnest($3::uuid[]) AS option_id
            `,
            [
              answerId,
              answer.questionVersionId,
              answer.optionIds,
            ],
          )
        }
      }

      // 8. Завершаем попытку.
      const [updatedRows, affectedRows] = await manager.query(
        `
      UPDATE quiz_attempts
      SET
        status = 'completed',
        score = $2::numeric,
        max_score = $3::numeric,
        score_percent = $4::numeric,
        is_passed = $5,
        completed_at = now()
      WHERE id = $1
        AND status = 'in_progress'
      RETURNING completed_at AS "completedAt"
      `,
        [
          attemptId,
          fromCents(scoreCents),
          fromCents(maxCents),
          scorePercent.toFixed(2),
          isPassed,
        ],
      ) as [
        Array<{ completedAt: Date }>,
        number,
      ]

      const updatedAttempt = updatedRows[0]

      if (affectedRows !== 1 || !updatedAttempt) {
        throw new Error('Failed to complete attempt')
      }

      return {
        id: attemptId,
        score: scoreCents / 100,
        maxScore: maxCents / 100,
        scorePercent,
        isPassed,
        completedAt: updatedAttempt.completedAt.toISOString(),
      }
    })
  }

  /**
   * Возвращает последние 100 попыток пользователя.
   */
  async getHistory(userId: string): Promise<{
    id: string
    quizId: string
    quizTitle: string
    quizVersionId: string
    versionNumber: number
    status: AttemptStatus
    score: number | null
    maxScore: number | null
    scorePercent: number | null
    isPassed: boolean | null
    startedAt: string
    completedAt: string | null
  }[]> {
    const rows = await AppDataSource.query(
      `
    SELECT
      a.id,
      v.quiz_id AS "quizId",
      q.title AS "quizTitle",
      a.quiz_version_id AS "quizVersionId",
      v.version_number AS "versionNumber",
      a.status,
      a.score::text,
      a.max_score::text AS "maxScore",
      a.score_percent::text AS "scorePercent",
      a.is_passed AS "isPassed",
      a.started_at AS "startedAt",
      a.completed_at AS "completedAt"
    FROM quiz_attempts a
    JOIN quiz_versions v
      ON v.id = a.quiz_version_id
    JOIN quizzes q
      ON q.id = v.quiz_id
    WHERE a.user_id = $1
    ORDER BY a.started_at DESC, a.id DESC
    LIMIT 100
    `,
      [userId],
    ) as HistoryRow[]

    return rows.map(toHistoryDto)
  }

  /**
   * Возвращает подробный результат только владельцу
   * завершённой попытки.
   */
  async getResult(userId: string, attemptId: string): Promise<{
    questions: {
      questionVersionId: string
      type: QuestionType
      content: string
      explanation: string | null
      points: number
      awardedPoints: number
      isCorrect: boolean
      options: {
        id: string
        content: string
        isCorrect: boolean
        selected: boolean
      }[]
    }[]
    id: string
    quizId: string
    quizTitle: string
    quizVersionId: string
    versionNumber: number
    status: AttemptStatus
    score: number | null
    maxScore: number | null
    scorePercent: number | null
    isPassed: boolean | null
    startedAt: string
    completedAt: string | null
  }> {
    const attempts = await AppDataSource.query(
      `
    SELECT
      a.id,
      v.quiz_id AS "quizId",
      q.title AS "quizTitle",
      a.quiz_version_id AS "quizVersionId",
      v.version_number AS "versionNumber",
      a.status,
      a.score::text,
      a.max_score::text AS "maxScore",
      a.score_percent::text AS "scorePercent",
      a.is_passed AS "isPassed",
      a.started_at AS "startedAt",
      a.completed_at AS "completedAt"
    FROM quiz_attempts a
    JOIN quiz_versions v
      ON v.id = a.quiz_version_id
    JOIN quizzes q
      ON q.id = v.quiz_id
    WHERE a.id = $1
      AND a.user_id = $2
    `,
      [attemptId, userId],
    ) as HistoryRow[]

    const attempt = attempts[0]

    if (!attempt) {
      throw new AttemptRequestError(404, 'Attempt not found')
    }

    if (attempt.status !== 'completed') {
      throw new AttemptRequestError(
        409,
        'Attempt is not completed',
      )
    }

    const questions = await AppDataSource.query(
      `
    SELECT
      qvq.question_version_id AS "questionVersionId",
      qv.question_type AS type,
      qv.content,
      qv.explanation,
      qvq.points::text,
      aa.is_correct AS "isCorrect",
      aa.awarded_points::text AS "awardedPoints"
    FROM quiz_version_questions qvq
    JOIN question_versions qv
      ON qv.id = qvq.question_version_id
    LEFT JOIN attempt_answers aa
      ON aa.attempt_id = $1
      AND aa.quiz_version_id = $2
      AND aa.question_version_id =
          qvq.question_version_id
    WHERE qvq.quiz_version_id = $2
    ORDER BY qvq.position
    `,
      [attemptId, attempt.quizVersionId],
    ) as Array<{
      questionVersionId: string
      type: QuestionType
      content: string
      explanation: string | null
      points: string
      isCorrect: boolean | null
      awardedPoints: string | null
    }>

    if (
      questions.length === 0
      || questions.some(
        q => q.isCorrect === null || q.awardedPoints === null,
      )
    ) {
      throw new Error('Incomplete stored attempt results')
    }

    const options = await AppDataSource.query(
      `
    SELECT
      opt.question_version_id AS "questionVersionId",
      opt.id,
      opt.content,
      opt.is_correct AS "isCorrect",
      (selected.answer_option_version_id IS NOT NULL)
        AS selected
    FROM answer_option_versions opt

    LEFT JOIN attempt_answers aa
      ON aa.attempt_id = $1
      AND aa.question_version_id =
          opt.question_version_id

    LEFT JOIN attempt_answer_options selected
      ON selected.attempt_answer_id = aa.id
      AND selected.question_version_id =
          opt.question_version_id
      AND selected.answer_option_version_id = opt.id

    WHERE opt.question_version_id = ANY($2::uuid[])
    ORDER BY opt.position, opt.id
    `,
      [
        attemptId,
        questions.map(q => q.questionVersionId),
      ],
    ) as Array<{
      questionVersionId: string
      id: string
      content: string
      isCorrect: boolean
      selected: boolean
    }>

    return {
      ...toHistoryDto(attempt),

      questions: questions.map(question => ({
        questionVersionId: question.questionVersionId,
        type: question.type,
        content: question.content,
        explanation: question.explanation,
        points: Number(question.points),
        awardedPoints: Number(question.awardedPoints),
        isCorrect: question.isCorrect!,

        options: options
          .filter(
            option =>
              option.questionVersionId
              === question.questionVersionId,
          )
          .map(option => ({
            id: option.id,
            content: option.content,
            isCorrect: option.isCorrect,
            selected: option.selected,
          })),
      })),
    }
  }

  /**
   * Возвращает вопросы версии, закреплённой за попыткой.
   * Не раскрывает правильные ответы.
   */
  async getAttemptQuestions(
    userId: string,
    attemptId: string,
  ): Promise<Static<typeof QuizDetailsSchema>> {
    const rows = await AppDataSource.query(
      `
    SELECT
      q.id,
      q.title,
      q.description,
      q.category_id AS "categoryId",
      q.difficulty,
      v.id AS "quizVersionId",
      v.version_number AS "versionNumber",
      v.passing_score::text AS "passingScore"
    FROM quiz_attempts a
    JOIN quiz_versions v
      ON v.id = a.quiz_version_id
    JOIN quizzes q
      ON q.id = v.quiz_id
    WHERE a.id = $1
      AND a.user_id = $2
      AND a.status = 'in_progress'
    `,
      [attemptId, userId],
    ) as Array<{
      id: string
      title: string
      description: string | null
      categoryId: string | null
      difficulty: 1 | 2 | 3
      quizVersionId: string
      versionNumber: number
      passingScore: string
    }>

    const quiz = rows[0]

    if (!quiz) {
      throw new AttemptRequestError(
        404,
        'Active attempt not found',
      )
    }

    const items = await AppDataSource.query(
      `
    SELECT
      qvq.question_version_id AS "questionId",
      qv.question_type AS type,
      qv.content,
      qv.difficulty,
      qvq.position,
      qvq.points::text,
      opt.id AS "optionId",
      opt.content AS "optionContent",
      opt.position AS "optionPosition"
    FROM quiz_version_questions qvq
    JOIN question_versions qv
      ON qv.id = qvq.question_version_id
    JOIN answer_option_versions opt
      ON opt.question_version_id = qv.id
    WHERE qvq.quiz_version_id = $1
    ORDER BY qvq.position, opt.position
    `,
      [quiz.quizVersionId],
    ) as Array<{
      questionId: string
      type: QuestionType
      content: string
      difficulty: 1 | 2 | 3
      position: number
      points: string
      optionId: string
      optionContent: string
      optionPosition: number
    }>

    const questions = new Map<
      string,
      Static<typeof QuizDetailsSchema>['questions'][number]
    >()

    for (const item of items) {
      let question = questions.get(item.questionId)

      if (!question) {
        question = {
          id: item.questionId,
          type: item.type,
          content: item.content,
          difficulty: item.difficulty,
          position: item.position,
          points: Number(item.points),
          options: [],
        }

        questions.set(item.questionId, question)
      }

      question.options.push({
        id: item.optionId,
        content: item.optionContent,
        position: item.optionPosition,
      })
    }

    if (questions.size === 0) {
      throw new Error('Quiz version has no questions')
    }

    return {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      categoryId: quiz.categoryId,
      difficulty: quiz.difficulty,
      quizVersionId: quiz.quizVersionId,
      versionNumber: quiz.versionNumber,
      passingScore: Number(quiz.passingScore),
      questions: [...questions.values()],
    }
  }
}

export const attemptService = new AttemptService()
