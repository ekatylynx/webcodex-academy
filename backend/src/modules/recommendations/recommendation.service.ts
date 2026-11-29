import type { Difficulty, RecommendationCandidate } from './recommendation.rules.js'

import { AppDataSource } from '../../db/data-source.js'
import {
  buildRecommendations,

} from './recommendation.rules.js'

interface CandidateRow {
  quizId: string
  quizTitle: string
  categoryId: string | null
  difficulty: Difficulty

  articleId: string
  articleTitle: string
  volumeSlug: string
  articleCompleted: boolean

  lastScorePercent: string | null
}

export class RecommendationService {
  async getRecommendations(userId: string): Promise<any> {
    const rows = await AppDataSource.query(
      `
      SELECT
        q.id AS "quizId",
        q.title AS "quizTitle",
        q.category_id AS "categoryId",
        q.difficulty,

        a.id AS "articleId",
        a.title AS "articleTitle",
        v.slug AS "volumeSlug",

        COALESCE(
          p.status = 'completed',
          false
        ) AS "articleCompleted",

        latest_attempt.score_percent::text
          AS "lastScorePercent"

      FROM article_quizzes aq

      JOIN articles a
        ON a.id = aq.article_id

      JOIN chapters c
        ON c.id = a.chapter_id

      JOIN sections s
        ON s.id = c.section_id

      JOIN volumes v
        ON v.id = s.volume_id

      JOIN quizzes q
        ON q.id = aq.quiz_id

      -- Последняя версия опубликованного теста.
      JOIN LATERAL (
        SELECT qv.id
        FROM quiz_versions qv
        WHERE qv.quiz_id = q.id
        ORDER BY qv.version_number DESC
        LIMIT 1
      ) current_version ON true

      -- Последняя завершённая попытка пользователя
      -- по этому тесту, независимо от версии.
      LEFT JOIN LATERAL (
        SELECT
          att.score_percent,
          att.completed_at
        FROM quiz_attempts att

        JOIN quiz_versions attempted_version
          ON attempted_version.id = att.quiz_version_id

        WHERE attempted_version.quiz_id = q.id
          AND att.user_id = $1
          AND att.status = 'completed'

        ORDER BY
          att.completed_at DESC,
          att.id DESC

        LIMIT 1
      ) latest_attempt ON true

      LEFT JOIN user_article_progress p
        ON p.article_id = a.id
        AND p.user_id = $1

      WHERE
        a.status = 'published'
        AND s.is_published = true
        AND v.is_published = true
        AND q.status = 'published'

        AND EXISTS (
          SELECT 1
          FROM quiz_version_questions qvq
          WHERE qvq.quiz_version_id = current_version.id
        )

      ORDER BY
        q.id,
        COALESCE(p.status = 'completed', false) DESC,
        aq.position,
        a.position,
        a.id
      `,
      [userId],
    ) as CandidateRow[]

    const candidates: RecommendationCandidate[]
      = rows.map(row => ({
        quizId: row.quizId,
        quizTitle: row.quizTitle,
        categoryId: row.categoryId,
        difficulty: row.difficulty,

        articleId: row.articleId,
        articleTitle: row.articleTitle,
        volumeSlug: row.volumeSlug,
        articleCompleted: row.articleCompleted,

        lastScorePercent:
          row.lastScorePercent === null
            ? null
            : Number(row.lastScorePercent),
      }))

    return buildRecommendations(candidates)
  }
}

export const recommendationService
  = new RecommendationService()
