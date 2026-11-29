import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../db/data-source.js'

const Uuid = Type.String({ format: 'uuid' })

const Slug = Type.String({
  minLength: 1,
  maxLength: 80,
  pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
})

const Title = Type.String({
  minLength: 1,
  maxLength: 200,
})

const Base = {
  slug: Slug,
  title: Title,
}

const CreateNodeSchema = Type.Union([
  Type.Object({
    type: Type.Literal('volume'),
    ...Base,
    isPublished: Type.Boolean(),
  }),

  Type.Object({
    type: Type.Literal('section'),
    ...Base,
    volumeId: Uuid,
    isPublished: Type.Boolean(),
  }),

  Type.Object({
    type: Type.Literal('chapter'),
    ...Base,
    sectionId: Uuid,
    parentId: Type.Union([Uuid, Type.Null()]),
  }),
])

type CreateNode = Static<typeof CreateNodeSchema>

export const adminCatalogRoutes: FastifyPluginAsync
  = async (app) => {
    // Для выпадающих списков администратора
    // возвращаем и опубликованные, и черновые узлы.
    app.get('/catalog/tree', async () => {
      const [volumes, sections, chapters]
        = await Promise.all([
          AppDataSource.query(`
            SELECT
              id, slug, title, position,
              is_published AS "isPublished"
            FROM volumes
            ORDER BY position, title
          `),

          AppDataSource.query(`
            SELECT
              id, volume_id AS "volumeId",
              slug, title, position,
              is_published AS "isPublished"
            FROM sections
            ORDER BY position, title
          `),

          AppDataSource.query(`
            SELECT
              id, section_id AS "sectionId",
              parent_id AS "parentId",
              slug, title, position
            FROM chapters
            ORDER BY position, title
          `),
        ])

      return { volumes, sections, chapters }
    })

    app.post<{ Body: CreateNode }>(
      '/catalog/nodes',
      {
        schema: {
          body: CreateNodeSchema,
        },
      },
      async (request, reply) => {
        const input = request.body

        try {
          let rows: Array<{ id: string }>

          if (input.type === 'volume') {
            rows = await AppDataSource.query(
              `
              INSERT INTO volumes (
                slug, title, position, is_published
              )
              VALUES (
                $1, $2,
                (SELECT COALESCE(MAX(position), -10) + 10
                 FROM volumes),
                $3
              )
              RETURNING id
              `,
              [
                input.slug,
                input.title,
                input.isPublished,
              ],
            )
          }
          else if (input.type === 'section') {
            rows = await AppDataSource.query(
              `
              INSERT INTO sections (
                volume_id, slug, title,
                position, is_published
              )
              VALUES (
                $1, $2, $3,
                (
                  SELECT COALESCE(MAX(position), -10) + 10
                  FROM sections
                  WHERE volume_id = $1
                ),
                $4
              )
              RETURNING id
              `,
              [
                input.volumeId,
                input.slug,
                input.title,
                input.isPublished,
              ],
            )
          }
          else {
            // Родительская глава обязана принадлежать
            // тому же разделу.
            if (input.parentId) {
              const parents = await AppDataSource.query(
                `
                SELECT id
                FROM chapters
                WHERE id = $1 AND section_id = $2
                `,
                [input.parentId, input.sectionId],
              ) as Array<{ id: string }>

              if (parents.length === 0) {
                return reply.code(400).send({
                  error: 'Invalid parent chapter',
                })
              }
            }

            rows = await AppDataSource.query(
              `
              INSERT INTO chapters (
                section_id, parent_id,
                slug, title, position
              )
              VALUES (
                $1, $2, $3, $4,
                (
                  SELECT COALESCE(MAX(position), -10) + 10
                  FROM chapters
                  WHERE section_id = $1
                    AND parent_id IS NOT DISTINCT FROM $2::uuid
                )
              )
              RETURNING id
              `,
              [
                input.sectionId,
                input.parentId,
                input.slug,
                input.title,
              ],
            )
          }

          return reply.code(201).send({
            id: rows[0]?.id,
            type: input.type,
          })
        }
        catch (error) {
          const databaseError = error as {
            code?: string
          }

          if (databaseError.code === '23505') {
            return reply.code(409).send({
              error: 'Slug already exists in this location',
            })
          }

          if (databaseError.code === '23503') {
            return reply.code(400).send({
              error: 'Parent catalog node not found',
            })
          }

          throw error
        }
      },
    )
  }
