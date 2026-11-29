import { AppDataSource } from '../../db/data-source.js'
import { FavoriteArticle } from './entities/favorite-article.entity.js'
import { FavoriteQuiz } from './entities/favorite-quiz.entity.js'

interface FavoriteArticleRow {
  articleId: string
  title: string
  volumeSlug: string
  addedAt: Date
}

interface FavoriteQuizRow {
  quizId: string
  title: string
  difficulty: number
  addedAt: Date
}

export class FavoritesService {
  // eslint-disable-next-line ts/explicit-function-return-type
  async getFavorites(userId: string) {
    const [articles, quizzes] = await Promise.all([
      AppDataSource.query(
        `
        SELECT
          a.id AS "articleId",
          a.title,
          v.slug AS "volumeSlug",
          f.created_at AS "addedAt"
        FROM favorite_articles f
        JOIN articles a ON a.id = f.article_id
        JOIN chapters c ON c.id = a.chapter_id
        JOIN sections s ON s.id = c.section_id
        JOIN volumes v ON v.id = s.volume_id
        WHERE f.user_id = $1
          AND a.status = 'published'
          AND s.is_published = true
          AND v.is_published = true
        ORDER BY f.created_at DESC
        `,
        [userId],
      ) as Promise<FavoriteArticleRow[]>,

      AppDataSource.query(
        `
        SELECT
          q.id AS "quizId",
          q.title,
          q.difficulty,
          f.created_at AS "addedAt"
        FROM favorite_quizzes f
        JOIN quizzes q ON q.id = f.quiz_id
        WHERE f.user_id = $1
          AND q.status = 'published'
          AND EXISTS (
            SELECT 1
            FROM quiz_versions qv
            WHERE qv.quiz_id = q.id
          )
        ORDER BY f.created_at DESC
        `,
        [userId],
      ) as Promise<FavoriteQuizRow[]>,
    ])

    return {
      articles: articles.map(item => ({
        ...item,
        addedAt: item.addedAt.toISOString(),
      })),

      quizzes: quizzes.map(item => ({
        ...item,
        addedAt: item.addedAt.toISOString(),
      })),
    }
  }

  async addArticle(userId: string, articleId: string): Promise<boolean> {
    const available = await AppDataSource.query(
      `
      SELECT 1
      FROM articles a
      JOIN chapters c ON c.id = a.chapter_id
      JOIN sections s ON s.id = c.section_id
      JOIN volumes v ON v.id = s.volume_id
      WHERE a.id = $1
        AND a.status = 'published'
        AND s.is_published = true
        AND v.is_published = true
      `,
      [articleId],
    ) as unknown[]

    if (available.length === 0) {
      return false
    }

    await AppDataSource.getRepository(FavoriteArticle)
      .createQueryBuilder()
      .insert()
      .values({ userId, articleId })
      .orIgnore()
      .execute()

    return true
  }

  async addQuiz(userId: string, quizId: string): Promise<boolean> {
    const available = await AppDataSource.query(
      `
      SELECT 1
      FROM quizzes q
      WHERE q.id = $1
        AND q.status = 'published'
        AND EXISTS (
          SELECT 1
          FROM quiz_versions qv
          WHERE qv.quiz_id = q.id
        )
      `,
      [quizId],
    ) as unknown[]

    if (available.length === 0) {
      return false
    }

    await AppDataSource.getRepository(FavoriteQuiz)
      .createQueryBuilder()
      .insert()
      .values({ userId, quizId })
      .orIgnore()
      .execute()

    return true
  }

  async removeArticle(userId: string, articleId: string): Promise<void> {
    await AppDataSource.getRepository(FavoriteArticle)
      .delete({ userId, articleId })
  }

  async removeQuiz(userId: string, quizId: string): Promise<void> {
    await AppDataSource.getRepository(FavoriteQuiz)
      .delete({ userId, quizId })
  }
}

export const favoritesService = new FavoritesService()
