import { Type } from '@sinclair/typebox'

export const FavoriteParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

export const FavoritesResponseSchema = Type.Object({
  articles: Type.Array(
    Type.Object({
      articleId: Type.String({ format: 'uuid' }),
      title: Type.String(),
      volumeSlug: Type.String(),
      addedAt: Type.String({ format: 'date-time' }),
    }),
  ),

  quizzes: Type.Array(
    Type.Object({
      quizId: Type.String({ format: 'uuid' }),
      title: Type.String(),
      difficulty: Type.Integer({
        minimum: 1,
        maximum: 3,
      }),
      addedAt: Type.String({ format: 'date-time' }),
    }),
  ),
})

export const FavoriteSavedSchema = Type.Object({
  favorited: Type.Literal(true),
})

export const FavoriteErrorSchema = Type.Object({
  error: Type.String(),
})
