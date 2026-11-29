import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../db/data-source.js'

const Uuid = Type.String({ format: 'uuid' })

const OptionSchema = Type.Object({
  content: Type.String({
    minLength: 1,
    maxLength: 1000,
  }),
  isCorrect: Type.Boolean(),
})

const QuestionSchema = Type.Object({
  type: Type.Union([
    Type.Literal('single_choice'),
    Type.Literal('multiple_choice'),
    Type.Literal('true_false'),
  ]),

  content: Type.String({
    minLength: 1,
    maxLength: 10000,
  }),

  explanation: Type.String({
    maxLength: 10000,
  }),

  points: Type.Number({
    exclusiveMinimum: 0,
    maximum: 100,
  }),

  options: Type.Array(OptionSchema, {
    minItems: 2,
    maxItems: 8,
  }),
})

const CreateQuizSchema = Type.Object({
  title: Type.String({
    minLength: 1,
    maxLength: 240,
  }),

  description: Type.String({
    maxLength: 2000,
  }),

  categoryId: Type.Union([Uuid, Type.Null()]),

  difficulty: Type.Union([
    Type.Literal(1),
    Type.Literal(2),
    Type.Literal(3),
  ]),

  passingScore: Type.Number({
    minimum: 0,
    maximum: 100,
  }),

  articleIds: Type.Array(Uuid, {
    uniqueItems: true,
    maxItems: 20,
  }),

  questions: Type.Array(QuestionSchema, {
    minItems: 1,
    maxItems: 30,
  }),
})

type CreateQuiz = Static<typeof CreateQuizSchema>

function validateQuiz(input: CreateQuiz): string | null {
  for (const [index, question] of input.questions.entries()) {
    const correct = question.options.filter(
      option => option.isCorrect,
    ).length

    if (
      question.type !== 'multiple_choice'
      && correct !== 1
    ) {
      return `Question ${index + 1}: select one correct option`
    }

    if (
      question.type === 'multiple_choice'
      && (correct < 2 || correct === question.options.length)
    ) {
      return `Question ${index + 1}: invalid correct options`
    }

    if (
      question.type === 'true_false'
      && question.options.length !== 2
    ) {
      return `Question ${index + 1}: expected two options`
    }
  }

  return null
}

export const adminQuizRoutes: FastifyPluginAsync
  = async (app) => {
    // Категории тестов — для выпадающего списка.
    app.get('/quiz-categories', async () => {
      return AppDataSource.query(`
        SELECT id, slug, name
        FROM quiz_categories
        ORDER BY name
      `)
    })

    app.post<{
      Body: {
        slug: string
        name: string
      }
    }>(
      '/quiz-categories',
      {
        schema: {
          body: Type.Object({
            slug: Type.String({
              pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
              maxLength: 120,
            }),
            name: Type.String({
              minLength: 1,
              maxLength: 200,
            }),
          }),
        },
      },
      async (request, reply) => {
        const { slug, name } = request.body

        try {
          const rows = await AppDataSource.query(
            `
            INSERT INTO quiz_categories (slug, name)
            VALUES ($1, $2)
            RETURNING id
            `,
            [slug, name],
          ) as Array<{ id: string }>

          return reply.code(201).send({
            id: rows[0]?.id,
          })
        }
        catch (error) {
          if ((error as { code?: string }).code === '23505') {
            return reply.code(409).send({
              error: 'Category slug already exists',
            })
          }

          throw error
        }
      },
    )

    // Создать тест со всеми вопросами.
    app.post<{ Body: CreateQuiz }>(
      '/quizzes',
      {
        schema: { body: CreateQuizSchema },
        bodyLimit: 256 * 1024,
      },
      async (request, reply) => {
        const input = request.body
        const invalid = validateQuiz(input)

        if (invalid) {
          return reply.code(400).send({
            error: invalid,
          })
        }

        try {
          const result = await AppDataSource.transaction(
            async (manager) => {
              if (input.articleIds.length > 0) {
                const existing = await manager.query(
                  `
                  SELECT id
                  FROM articles
                  WHERE id = ANY($1::uuid[])
                  `,
                  [input.articleIds],
                ) as Array<{ id: string }>

                if (existing.length !== input.articleIds.length) {
                  throw new Error('Invalid articleIds')
                }
              }

              // Сначала создаём тест как черновик.
              const quizRows = await manager.query(
                `
                INSERT INTO quizzes (
                  title, description,
                  category_id, difficulty, status
                )
                VALUES ($1, $2, $3, $4, 'draft')
                RETURNING id
                `,
                [
                  input.title,
                  input.description,
                  input.categoryId,
                  input.difficulty,
                ],
              ) as Array<{ id: string }>

              const quizId = quizRows[0]?.id

              const versionRows = await manager.query(
                `
                INSERT INTO quiz_versions (
                  quiz_id, version_number, passing_score
                )
                VALUES ($1, 1, $2)
                RETURNING id
                `,
                [quizId, input.passingScore.toFixed(2)],
              ) as Array<{ id: string }>

              const quizVersionId = versionRows[0]?.id

              // Создаём версии всех вопросов и вариантов.
              for (
                const [index, question] of input.questions.entries()
              ) {
                const questions = await manager.query(
                  `
                  INSERT INTO questions (status)
                  VALUES ('published')
                  RETURNING id
                  `,
                ) as Array<{ id: string }>

                const versions = await manager.query(
                  `
                  INSERT INTO question_versions (
                    question_id,
                    version_number,
                    question_type,
                    content,
                    explanation,
                    difficulty
                  )
                  VALUES ($1, 1, $2, $3, $4, $5)
                  RETURNING id
                  `,
                  [
                    questions[0]?.id,
                    question.type,
                    question.content,
                    question.explanation,
                    input.difficulty,
                  ],
                ) as Array<{ id: string }>

                const questionVersionId = versions[0]?.id

                for (
                  const [position, option] of
                  question.options.entries()
                ) {
                  await manager.query(
                    `
                    INSERT INTO answer_option_versions (
                      question_version_id,
                      content,
                      is_correct,
                      position
                    )
                    VALUES ($1, $2, $3, $4)
                    `,
                    [
                      questionVersionId,
                      option.content,
                      option.isCorrect,
                      position,
                    ],
                  )
                }

                await manager.query(
                  `
                  INSERT INTO quiz_version_questions (
                    quiz_version_id,
                    question_version_id,
                    position,
                    points
                  )
                  VALUES ($1, $2, $3, $4)
                  `,
                  [
                    quizVersionId,
                    questionVersionId,
                    index,
                    question.points.toFixed(2),
                  ],
                )
              }

              // Связываем тест с выбранными статьями.
              for (const articleId of input.articleIds) {
                await manager.query(
                  `
                  INSERT INTO article_quizzes (
                    article_id, quiz_id, position
                  )
                  VALUES (
                    $1, $2,
                    (
                      SELECT COALESCE(MAX(position), -10) + 10
                      FROM article_quizzes
                      WHERE article_id = $1
                    )
                  )
                  `,
                  [articleId, quizId],
                )
              }

              // Опубликовать только после успешного
              // создания всех вопросов и связей.
              await manager.query(
                `
                UPDATE quizzes
                SET status = 'published'
                WHERE id = $1
                `,
                [quizId],
              )

              return {
                id: quizId,
                quizVersionId,
              }
            },
          )

          return reply.code(201).send(result)
        }
        catch (error) {
          if (
            error instanceof Error
            && error.message === 'Invalid articleIds'
          ) {
            return reply.code(400).send({
              error: error.message,
            })
          }

          if (
            (error as { code?: string }).code === '23503'
          ) {
            return reply.code(400).send({
              error: 'Invalid category or article reference',
            })
          }

          throw error
        }
      },
    )
  }
