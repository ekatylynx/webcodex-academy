import { AppDataSource } from '../../db/data-source.js'

type Difficulty = 1 | 2 | 3

interface VolumeRow {
  volumeId: string
  volumeSlug: string
  volumeTitle: string
  totalArticles: number
  completedArticles: number
}

interface QuizStatsRow {
  completedAttempts: number
  attemptedQuizzes: number
  passedQuizzes: number
  averageAttemptPercent: string
  averageBestPercent: string
}

interface DifficultyRow {
  difficulty: Difficulty
  completedAttempts: number
  attemptedQuizzes: number
  passedQuizzes: number
  averageBestPercent: string
}

interface RecentAttemptRow {
  id: string
  quizId: string
  quizTitle: string
  scorePercent: string
  isPassed: boolean
  completedAt: Date
}

function percent(completed: number, total: number): number {
  if (total === 0)
    return 0

  return Math.round((completed / total) * 100)
}

export class DashboardService {
  async getDashboard(userId: string): Promise<{
    articles: {
      totalArticles: number
      completedArticles: number
      completionPercent: number
    }
    volumes: {
      id: string
      slug: string
      title: string
      totalArticles: number
      completedArticles: number
      completionPercent: number
    }[]
    quizzes: {
      completedAttempts: number
      attemptedQuizzes: number
      passedQuizzes: number
      averageAttemptPercent: number
      averageBestPercent: number
    }
    byDifficulty: {
      difficulty: 1 | 2 | 3
      completedAttempts: number
      attemptedQuizzes: number
      passedQuizzes: number
      averageBestPercent: number
    }[]
    recentAttempts: {
      id: string
      quizId: string
      quizTitle: string
      scorePercent: number
      isPassed: boolean
      completedAt: string
    }[]
  }> {
    const volumeRows = await AppDataSource.query(
      `
      SELECT
        v.id AS "volumeId",
        v.slug AS "volumeSlug",
        v.title AS "volumeTitle",

        COUNT(DISTINCT a.id)::integer AS "totalArticles",

        COUNT(DISTINCT p.article_id)::integer
          AS "completedArticles"

      FROM volumes v

      LEFT JOIN sections s
        ON s.volume_id = v.id
        AND s.is_published = true

      LEFT JOIN chapters c
        ON c.section_id = s.id

      LEFT JOIN articles a
        ON a.chapter_id = c.id
        AND a.status = 'published'

      LEFT JOIN user_article_progress p
        ON p.article_id = a.id
        AND p.user_id = $1
        AND p.status = 'completed'

      WHERE v.is_published = true

      GROUP BY
        v.id, v.slug, v.title, v.position

      ORDER BY v.position, v.title
      `,
      [userId],
    ) as VolumeRow[]

    const quizStatsRows = await AppDataSource.query(
      `
      WITH completed AS (
        SELECT
          a.id,
          v.quiz_id,
          a.score_percent,
          a.is_passed

        FROM quiz_attempts a

        JOIN quiz_versions v
          ON v.id = a.quiz_version_id

        WHERE a.user_id = $1
          AND a.status = 'completed'
      ),

      best_by_quiz AS (
        SELECT
          quiz_id,
          MAX(score_percent) AS best_percent,
          BOOL_OR(COALESCE(is_passed, false)) AS passed

        FROM completed
        GROUP BY quiz_id
      )

      SELECT
        (SELECT COUNT(*) FROM completed)::integer
          AS "completedAttempts",

        (SELECT COUNT(*) FROM best_by_quiz)::integer
          AS "attemptedQuizzes",

        (
          SELECT COUNT(*)
          FROM best_by_quiz
          WHERE passed = true
        )::integer AS "passedQuizzes",

        COALESCE(
          (SELECT ROUND(AVG(score_percent), 2) FROM completed),
          0
        )::text AS "averageAttemptPercent",

        COALESCE(
          (SELECT ROUND(AVG(best_percent), 2) FROM best_by_quiz),
          0
        )::text AS "averageBestPercent"
      `,
      [userId],
    ) as QuizStatsRow[]

    const difficultyRows = await AppDataSource.query(
      `
      WITH completed AS (
        SELECT
          v.quiz_id,
          q.difficulty,
          a.score_percent,
          a.is_passed

        FROM quiz_attempts a

        JOIN quiz_versions v
          ON v.id = a.quiz_version_id

        JOIN quizzes q
          ON q.id = v.quiz_id

        WHERE a.user_id = $1
          AND a.status = 'completed'
      ),

      best_by_quiz AS (
        SELECT
          quiz_id,
          difficulty,
          MAX(score_percent) AS best_percent,
          BOOL_OR(COALESCE(is_passed, false)) AS passed

        FROM completed
        GROUP BY quiz_id, difficulty
      )

      SELECT
        b.difficulty,

        (
          SELECT COUNT(*)
          FROM completed c
          WHERE c.difficulty = b.difficulty
        )::integer AS "completedAttempts",

        COUNT(*)::integer AS "attemptedQuizzes",

        COUNT(*) FILTER (
          WHERE b.passed = true
        )::integer AS "passedQuizzes",

        ROUND(AVG(b.best_percent), 2)::text
          AS "averageBestPercent"

      FROM best_by_quiz b

      GROUP BY b.difficulty
      ORDER BY b.difficulty
      `,
      [userId],
    ) as DifficultyRow[]

    const recentRows = await AppDataSource.query(
      `
      SELECT
        a.id,
        q.id AS "quizId",
        q.title AS "quizTitle",
        a.score_percent::text AS "scorePercent",
        a.is_passed AS "isPassed",
        a.completed_at AS "completedAt"

      FROM quiz_attempts a

      JOIN quiz_versions v
        ON v.id = a.quiz_version_id

      JOIN quizzes q
        ON q.id = v.quiz_id

      WHERE a.user_id = $1
        AND a.status = 'completed'

      ORDER BY a.completed_at DESC, a.id DESC
      LIMIT 5
      `,
      [userId],
    ) as RecentAttemptRow[]

    // Формировка результата в виде DTO
    const volumes = volumeRows.map(row => ({
      id: row.volumeId,
      slug: row.volumeSlug,
      title: row.volumeTitle,
      totalArticles: row.totalArticles,
      completedArticles: row.completedArticles,
      completionPercent: percent(
        row.completedArticles,
        row.totalArticles,
      ),
    }))

    const totalArticles = volumes.reduce(
      (sum, volume) => sum + volume.totalArticles,
      0,
    )

    const completedArticles = volumes.reduce(
      (sum, volume) => sum + volume.completedArticles,
      0,
    )

    const quizStats = quizStatsRows[0]

    if (!quizStats) {
      throw new Error('Failed to calculate quiz statistics')
    }

    const byDifficulty = ([1, 2, 3] as const).map((difficulty) => {
      const row = difficultyRows.find(
        item => item.difficulty === difficulty,
      )

      return {
        difficulty,
        completedAttempts: row?.completedAttempts ?? 0,
        attemptedQuizzes: row?.attemptedQuizzes ?? 0,
        passedQuizzes: row?.passedQuizzes ?? 0,
        averageBestPercent: row
          ? Number(row.averageBestPercent)
          : 0,
      }
    })

    return {
      articles: {
        totalArticles,
        completedArticles,
        completionPercent: percent(
          completedArticles,
          totalArticles,
        ),
      },

      volumes,

      quizzes: {
        completedAttempts: quizStats.completedAttempts,
        attemptedQuizzes: quizStats.attemptedQuizzes,
        passedQuizzes: quizStats.passedQuizzes,
        averageAttemptPercent: Number(
          quizStats.averageAttemptPercent,
        ),
        averageBestPercent: Number(
          quizStats.averageBestPercent,
        ),
      },

      byDifficulty,

      recentAttempts: recentRows.map(row => ({
        id: row.id,
        quizId: row.quizId,
        quizTitle: row.quizTitle,
        scorePercent: Number(row.scorePercent),
        isPassed: row.isPassed,
        completedAt: row.completedAt.toISOString(),
      })),
    }
  }
}

export const dashboardService = new DashboardService()
