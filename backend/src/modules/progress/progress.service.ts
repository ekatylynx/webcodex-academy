import { AppDataSource } from '../../db/data-source.js'
import { Article } from '../catalog/entities/article.entity.js'
import { ArticleProgress } from './entities/article-progress.entity.js'

interface ProgressDto {
  articleId: string
  status: 'in_progress' | 'completed'
  completedAt: string | null
}

interface ProgressSummary {
  totalArticles: number
  completedArticles: number
  completionPercent: number
}

// interface CountRow {
//   count: string
// }

export class ProgressService {
  /**
   * Получить все записи прогресса пользователя.
   */
  async getProgress(userId: string): Promise<ProgressDto[]> {
    const records = await AppDataSource
      .getRepository(ArticleProgress)
      .find({
        where: { userId },
        order: { completedAt: 'DESC' },
      })

    return records.map(record => ({
      articleId: record.articleId,
      status: record.status,
      completedAt: record.completedAt?.toISOString() ?? null,
    }))
  }

  /**
   * Завершить опубликованную статью.
   * Повторное выполнение сохраняет исходную дату.
   */
  async completeArticle(
    userId: string,
    articleId: string,
  ): Promise<ProgressDto | null> {
    const result = await AppDataSource.query(
      `
      INSERT INTO user_article_progress (
        user_id,
        article_id,
        status,
        completed_at
      )
      SELECT
        $1,
        a.id,
        'completed',
        now()
      FROM articles a
      JOIN chapters c ON c.id = a.chapter_id
      JOIN sections s ON s.id = c.section_id
      JOIN volumes v ON v.id = s.volume_id
      WHERE a.id = $2
        AND a.status = 'published'
        AND s.is_published = true
        AND v.is_published = true

      ON CONFLICT (user_id, article_id)
      DO UPDATE SET
        status = 'completed',
        completed_at = COALESCE(
          user_article_progress.completed_at,
          EXCLUDED.completed_at
        )

      RETURNING article_id, status, completed_at
      `,
      [userId, articleId],
    ) as Array<{
      article_id: string
      status: 'completed'
      completed_at: Date
    }>

    const record = result[0]

    if (!record) {
      return null
    }

    return {
      articleId: record.article_id,
      status: record.status,
      completedAt: record.completed_at.toISOString(),
    }
  }

  /**
   * Вычислить прогресс по опубликованным статьям.
   */
  async getSummary(
    userId: string,
  ): Promise<ProgressSummary> {
    const publishedArticles = AppDataSource
      .getRepository(Article)
      .createQueryBuilder('article')
      .innerJoin('article.chapter', 'chapter')
      .innerJoin('chapter.section', 'section')
      .innerJoin('section.volume', 'volume')
      .where('article.status = :status', {
        status: 'published',
      })
      .andWhere('section.isPublished = true')
      .andWhere('volume.isPublished = true')

    const totalArticles = await publishedArticles.getCount()

    const completedArticles = await publishedArticles
      .clone()
      .innerJoin(
        ArticleProgress,
        'progress',
        `progress.articleId = article.id
         AND progress.userId = :userId
         AND progress.status = :completed`,
        {
          userId,
          completed: 'completed',
        },
      )
      .getCount()

    return {
      totalArticles,
      completedArticles,
      completionPercent: totalArticles === 0
        ? 0
        : Math.round(
            (completedArticles / totalArticles) * 100,
          ),
    }
  }
}

export const progressService = new ProgressService()
