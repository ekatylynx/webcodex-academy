import { Type } from '@sinclair/typebox'

const UuidSchema = Type.String({ format: 'uuid' })

export const AttemptParamsSchema = Type.Object({
  id: UuidSchema,
})

export const SubmitAttemptBodySchema = Type.Object(
  {
    answers: Type.Array(
      Type.Object(
        {
          questionVersionId: UuidSchema,

          optionIds: Type.Array(UuidSchema, {
            maxItems: 20,
            uniqueItems: true,
          }),
        },
        { additionalProperties: false },
      ),
      {
        minItems: 1,
        maxItems: 100,
      },
    ),
  },
  { additionalProperties: false },
)

export const CreatedAttemptSchema = Type.Object({
  id: UuidSchema,
  quizId: UuidSchema,
  quizVersionId: UuidSchema,
  status: Type.Literal('in_progress'),
  startedAt: Type.String({ format: 'date-time' }),
})

export const SubmittedAttemptSchema = Type.Object({
  id: UuidSchema,
  score: Type.Number(),
  maxScore: Type.Number(),
  scorePercent: Type.Number(),
  isPassed: Type.Boolean(),
  completedAt: Type.String({ format: 'date-time' }),
})

export const AttemptHistoryItemSchema = Type.Object({
  id: UuidSchema,
  quizId: UuidSchema,
  quizTitle: Type.String(),
  quizVersionId: UuidSchema,
  versionNumber: Type.Integer(),

  status: Type.Union([
    Type.Literal('in_progress'),
    Type.Literal('completed'),
    Type.Literal('abandoned'),
  ]),

  score: Type.Union([Type.Number(), Type.Null()]),
  maxScore: Type.Union([Type.Number(), Type.Null()]),
  scorePercent: Type.Union([Type.Number(), Type.Null()]),
  isPassed: Type.Union([Type.Boolean(), Type.Null()]),

  startedAt: Type.String({ format: 'date-time' }),
  completedAt: Type.Union([
    Type.String({ format: 'date-time' }),
    Type.Null(),
  ]),
})

export const AttemptResultSchema = Type.Object({
  ...AttemptHistoryItemSchema.properties,

  questions: Type.Array(
    Type.Object({
      questionVersionId: UuidSchema,

      type: Type.Union([
        Type.Literal('single_choice'),
        Type.Literal('multiple_choice'),
        Type.Literal('true_false'),
      ]),

      content: Type.String(),

      explanation: Type.Union([
        Type.String(),
        Type.Null(),
      ]),

      points: Type.Number(),
      awardedPoints: Type.Number(),
      isCorrect: Type.Boolean(),

      options: Type.Array(
        Type.Object({
          id: UuidSchema,
          content: Type.String(),
          isCorrect: Type.Boolean(),
          selected: Type.Boolean(),
        }),
      ),
    }),
  ),
})

export const AttemptErrorSchema = Type.Object({
  error: Type.String(),
})
