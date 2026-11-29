import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import {
  ArticleQuizParamsSchema,
  QuizDetailsSchema,
  QuizErrorSchema,
  QuizParamsSchema,
  QuizSummarySchema,
} from './quiz.schemas.js'

import { quizService } from './quiz.service.js'

type QuizParams = Static<typeof QuizParamsSchema>
type ArticleQuizParams
  = Static<typeof ArticleQuizParamsSchema>

export const quizRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/quizzes',
    {
      schema: {
        tags: ['Quizzes'],
        summary: 'Получить опубликованные тесты',
        response: {
          200: Type.Array(QuizSummarySchema),
        },
      },
    },
    async () => {
      return quizService.getQuizzes()
    },
  )

  app.get<{ Params: QuizParams }>(
    '/quizzes/:id',
    {
      schema: {
        tags: ['Quizzes'],
        summary: 'Получить вопросы теста',
        params: QuizParamsSchema,
        response: {
          200: QuizDetailsSchema,
          404: QuizErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const quiz = await quizService.getQuizById(
        request.params.id,
      )

      if (!quiz) {
        return reply.code(404).send({
          error: 'Quiz not found',
        })
      }

      return quiz
    },
  )

  app.get<{ Params: ArticleQuizParams }>(
    '/articles/:articleId/quizzes',
    {
      schema: {
        tags: ['Quizzes'],
        summary: 'Получить тесты учебной статьи',

        params: ArticleQuizParamsSchema,

        response: {
          200: Type.Array(QuizSummarySchema),
          404: QuizErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const quizzes = await quizService.getArticleQuizzes(
        request.params.articleId,
      )

      if (quizzes === null) {
        return reply.code(404).send({
          error: 'Article not found',
        })
      }

      return quizzes
    },
  )
}
