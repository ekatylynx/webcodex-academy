import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import {
  ArticleDetailsSchema,
  ArticleParamsSchema,
  ErrorSchema,
  VolumeDetailsSchema,
  VolumeParamsSchema,
  VolumeSchema,
} from './catalog.schemas.js'

import { catalogService } from './catalog.service.js'

type VolumeParams = Static<typeof VolumeParamsSchema>
type ArticleParams = Static<typeof ArticleParamsSchema>

export const catalogRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    '/volumes',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'Получить опубликованные тома',
        response: {
          200: Type.Array(VolumeSchema),
        },
      },
    },
    async () => {
      return catalogService.getVolumes()
    },
  )

  app.get<{ Params: VolumeParams }>(
    '/volumes/:slug',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'Получить структуру тома',
        params: VolumeParamsSchema,
        response: {
          200: VolumeDetailsSchema,
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { slug } = request.params

      const volume = await catalogService.getVolumeBySlug(slug)

      if (!volume) {
        return reply.code(404).send({
          error: 'Volume not found',
        })
      }

      return volume
    },
  )

  app.get<{ Params: ArticleParams }>(
    '/articles/:id',
    {
      schema: {
        tags: ['Catalog'],
        summary: 'Получить опубликованную статью',
        params: ArticleParamsSchema,
        response: {
          200: ArticleDetailsSchema,
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const article = await catalogService.getArticleById(
        request.params.id,
      )

      if (!article) {
        return reply.code(404).send({
          error: 'Article not found',
        })
      }

      return article
    },
  )
}
