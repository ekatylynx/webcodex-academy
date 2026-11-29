import { Type } from '@sinclair/typebox'

export const ProgressParamsSchema = Type.Object({
  articleId: Type.String({ format: 'uuid' }),
})

export const ArticleProgressSchema = Type.Object({
  articleId: Type.String({ format: 'uuid' }),
  status: Type.Union([
    Type.Literal('in_progress'),
    Type.Literal('completed'),
  ]),
  completedAt: Type.Union([
    Type.String({ format: 'date-time' }),
    Type.Null(),
  ]),
})

export const ProgressSummarySchema = Type.Object({
  totalArticles: Type.Integer(),
  completedArticles: Type.Integer(),
  completionPercent: Type.Number(),
})

export const ProgressErrorSchema = Type.Object({
  error: Type.String(),
})

export const DashboardSchema = Type.Object({
  articles: Type.Object({
    totalArticles: Type.Integer(),
    completedArticles: Type.Integer(),
    completionPercent: Type.Number(),
  }),

  volumes: Type.Array(
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      slug: Type.String(),
      title: Type.String(),
      totalArticles: Type.Integer(),
      completedArticles: Type.Integer(),
      completionPercent: Type.Number(),
    }),
  ),

  quizzes: Type.Object({
    completedAttempts: Type.Integer(),
    attemptedQuizzes: Type.Integer(),
    passedQuizzes: Type.Integer(),
    averageAttemptPercent: Type.Number(),
    averageBestPercent: Type.Number(),
  }),

  byDifficulty: Type.Array(
    Type.Object({
      difficulty: Type.Integer({
        minimum: 1,
        maximum: 3,
      }),
      completedAttempts: Type.Integer(),
      attemptedQuizzes: Type.Integer(),
      passedQuizzes: Type.Integer(),
      averageBestPercent: Type.Number(),
    }),
  ),

  recentAttempts: Type.Array(
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      quizId: Type.String({ format: 'uuid' }),
      quizTitle: Type.String(),
      scorePercent: Type.Number(),
      isPassed: Type.Boolean(),
      completedAt: Type.String({ format: 'date-time' }),
    }),
  ),
})
