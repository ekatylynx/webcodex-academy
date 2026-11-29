import { Type } from '@sinclair/typebox'

export const RecommendationSchema = Type.Object({
  id: Type.String(),

  kind: Type.Union([
    Type.Literal('review'),
    Type.Literal('practice'),
    Type.Literal('advance'),
    Type.Literal('diagnostic'),
  ]),

  title: Type.String(),
  reason: Type.String(),

  lastScorePercent: Type.Union([
    Type.Number(),
    Type.Null(),
  ]),

  targetHref: Type.String(),
  actionLabel: Type.String(),
})

export const RecommendationsResponseSchema
  = Type.Array(RecommendationSchema)

export const RecommendationErrorSchema = Type.Object({
  error: Type.String(),
})
