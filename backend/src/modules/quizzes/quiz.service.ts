import type { Static } from '@sinclair/typebox'

import type {
  QuizDetailsSchema,
  QuizSummarySchema,
} from './quiz.schemas.js'

import { AppDataSource } from '../../db/data-source.js'
import { QuizVersionQuestion } from './entities/quiz-version-question.entity.js'
import { QuizVersion } from './entities/quiz-version.entity.js'

import { Quiz } from './entities/quiz.entity.js'

type QuizSummaryDto = Static<typeof QuizSummarySchema>
type QuizDetailsDto = Static<typeof QuizDetailsSchema>

function toSummary(quiz: Quiz): QuizSummaryDto {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description,
    categoryId: quiz.categoryId,
    difficulty: quiz.difficulty,
  }
}

export class QuizService {
  /**
   * Получить тесты, для которых опубликована версия
   */
  async getQuizzes(): Promise<QuizSummaryDto[]> {
    const quizzes = await AppDataSource
      .getRepository(Quiz)
      .createQueryBuilder('quiz')
      .innerJoin(
        QuizVersion,
        'version',
        'version.quizId = quiz.id',
      )
      .where('quiz.status = :status', {
        status: 'published',
      })
      .distinct(true)
      .orderBy('quiz.createdAt', 'DESC')
      .getMany()

    return quizzes.map(toSummary)
  }

  /**
   * Получить актуальную опубликованную версию теста
   * Правильные ответы клиенту не передаются
   */
  async getQuizById(
    id: string,
  ): Promise<QuizDetailsDto | null> {
    const quiz = await AppDataSource
      .getRepository(Quiz)
      .findOneBy({
        id,
        status: 'published',
      })

    if (!quiz) {
      return null
    }

    const version = await AppDataSource
      .getRepository(QuizVersion)
      .findOne({
        where: { quizId: quiz.id },
        order: { versionNumber: 'DESC' },
      })

    if (!version) {
      return null
    }

    const entries = await AppDataSource
      .getRepository(QuizVersionQuestion)
      .createQueryBuilder('entry')
      .innerJoinAndSelect(
        'entry.questionVersion',
        'question',
      )
      .leftJoinAndSelect(
        'question.options',
        'option',
      )
      .where('entry.quizVersionId = :versionId', {
        versionId: version.id,
      })
      .orderBy('entry.position', 'ASC')
      .addOrderBy('option.position', 'ASC')
      .getMany()

    if (
      entries.length === 0
      || entries.some(
        entry => entry.questionVersion.options.length < 2,
      )
    ) {
      throw new Error(
        'Published quiz contains invalid question data',
      )
    }

    return {
      ...toSummary(quiz),

      quizVersionId: version.id,
      versionNumber: version.versionNumber,
      passingScore: Number(version.passingScore),

      questions: entries.map((entry) => {
        const question = entry.questionVersion

        return {
          id: question.id,
          type: question.questionType,
          content: question.content,
          difficulty: question.difficulty,
          position: entry.position,
          points: Number(entry.points),

          options: question.options.map(option => ({
            id: option.id,
            content: option.content,
            position: option.position,
          })),
        }
      }),
    }
  }

  /**
   * Получить опубликованные тесты,
   * связанные с конкретной опубликованной статьей.
   *
   * null — статья не найдена или не опубликована.
   * [] — статья существует, но тестов нет.
   */
  async getArticleQuizzes(
    articleId: string,
  ): Promise<QuizSummaryDto[] | null> {
  // 1. Проверяем доступность статьи.
    const articles = await AppDataSource.query(
      `
    SELECT a.id
    FROM articles a
    JOIN chapters c
      ON c.id = a.chapter_id
    JOIN sections s
      ON s.id = c.section_id
    JOIN volumes v
      ON v.id = s.volume_id
    WHERE a.id = $1
      AND a.status = 'published'
      AND s.is_published = true
      AND v.is_published = true
    LIMIT 1
    `,
      [articleId],
    ) as Array<{ id: string }>

    if (articles.length === 0) {
      return null
    }

    // 2. Получаем связанные опубликованные тесты.
    const quizzes = await AppDataSource.query(
      `
    SELECT
      q.id,
      q.title,
      q.description,
      q.category_id AS "categoryId",
      q.difficulty
    FROM article_quizzes aq

    JOIN quizzes q
      ON q.id = aq.quiz_id

    JOIN LATERAL (
      SELECT v.id
      FROM quiz_versions v
      WHERE v.quiz_id = q.id
      ORDER BY v.version_number DESC
      LIMIT 1
    ) latest ON true

    WHERE aq.article_id = $1
      AND q.status = 'published'

      AND EXISTS (
        SELECT 1
        FROM quiz_version_questions qvq
        WHERE qvq.quiz_version_id = latest.id
      )

    ORDER BY
      aq.position ASC,
      q.title ASC,
      q.id ASC
    `,
      [articleId],
    ) as QuizSummaryDto[]

    return quizzes
  }
}

export const quizService = new QuizService()
