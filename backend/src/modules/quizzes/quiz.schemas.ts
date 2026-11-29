import { Type } from '@sinclair/typebox'

export const QuizParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

export const QuizSummarySchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  title: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  categoryId: Type.Union([
    Type.String({ format: 'uuid' }),
    Type.Null(),
  ]),
  difficulty: Type.Integer({ minimum: 1, maximum: 3 }),
})

export const QuizOptionSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  content: Type.String(),
  position: Type.Integer(),
})

export const QuizQuestionSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  type: Type.Union([
    Type.Literal('single_choice'),
    Type.Literal('multiple_choice'),
    Type.Literal('true_false'),
  ]),
  content: Type.String(),
  difficulty: Type.Integer({ minimum: 1, maximum: 3 }),
  position: Type.Integer(),
  points: Type.Number(),
  options: Type.Array(QuizOptionSchema),
})

export const QuizDetailsSchema = Type.Object({
  ...QuizSummarySchema.properties,
  quizVersionId: Type.String({ format: 'uuid' }),
  versionNumber: Type.Integer(),
  passingScore: Type.Number(),
  questions: Type.Array(QuizQuestionSchema),
})

export const QuizErrorSchema = Type.Object({
  error: Type.String(),
})

export const ArticleQuizParamsSchema = Type.Object({
  articleId: Type.String({ format: 'uuid' }),
})
