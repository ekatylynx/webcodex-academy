import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'
import { AppDataSource } from '../../../db/data-source.js'

const ReorderSchema = Type.Object({
  kind: Type.Union([
    Type.Literal('section'),
    Type.Literal('chapter'),
  ]),
  id: Type.String({ format: 'uuid' }),
  direction: Type.Union([
    Type.Literal('up'),
    Type.Literal('down'),
  ]),
})

type ReorderBody = Static<typeof ReorderSchema>

interface NodeRow {
  id: string
}

interface SectionRow {
  volumeId: string
}

interface ChapterRow {
  sectionId: string
  parentId: string | null
}

export const adminCatalogOrderRoutes: FastifyPluginAsync
  = async (app) => {
    app.post<{ Body: ReorderBody }>(
      '/catalog/reorder',
      { schema: { body: ReorderSchema } },
      async (request, reply) => {
        const { kind, id, direction } = request.body

        const result = await AppDataSource.transaction(
          async (manager) => {
            let rows: NodeRow[]

            if (kind === 'section') {
              const selected = await manager.query(
                `
                SELECT volume_id AS "volumeId"
                FROM sections
                WHERE id = $1
                `,
                [id],
              ) as SectionRow[]

              if (!selected[0]) {
                return 'not_found' as const
              }

              // Блокируем родительский том,
              // чтобы сериализовать перестановки разделов.
              await manager.query(
                'SELECT id FROM volumes WHERE id = $1 FOR UPDATE',
                [selected[0].volumeId],
              )

              rows = await manager.query(
                `
                SELECT id
                FROM sections
                WHERE volume_id = $1
                ORDER BY position ASC, id ASC
                FOR UPDATE
                `,
                [selected[0].volumeId],
              )
            }
            else {
              const selected = await manager.query(
                `
                SELECT
                  section_id AS "sectionId",
                  parent_id AS "parentId"
                FROM chapters
                WHERE id = $1
                `,
                [id],
              ) as ChapterRow[]

              if (!selected[0]) {
                return 'not_found' as const
              }

              const { sectionId, parentId } = selected[0]

              // Блокируем раздел.
              await manager.query(
                'SELECT id FROM sections WHERE id = $1 FOR UPDATE',
                [sectionId],
              )

              rows = await manager.query(
                `
                SELECT id
                FROM chapters
                WHERE section_id = $1
                  AND parent_id IS NOT DISTINCT FROM $2::uuid
                ORDER BY position ASC, id ASC
                FOR UPDATE
                `,
                [sectionId, parentId],
              )
            }

            const index = rows.findIndex(
              row => row.id === id,
            )

            if (index < 0) {
              return 'not_found' as const
            }

            const nextIndex
              = index + (direction === 'up' ? -1 : 1)

            if (nextIndex < 0 || nextIndex >= rows.length) {
              return 'boundary' as const
            }

            // Меняем соседние элементы местами.
            // [rows[index], rows[nextIndex]] = [
            //   rows[nextIndex],
            //   rows[index],
            // ]

            const current = rows[index]!
            const neighbor = rows[nextIndex]!

            rows[index] = neighbor
            rows[nextIndex] = current

            const table
              = kind === 'section' ? 'sections' : 'chapters'

            // Перенумеровываем позиции внутри транзакции.
            for (let position = 0; position < rows.length; position++) {
              const row = rows[position]!
              await manager.query(
                `UPDATE ${table}
                 SET position = $2
                 WHERE id = $1`,
                [row.id, position * 10],
              )
            }

            return 'ok' as const
          },
        )

        if (result === 'not_found') {
          return reply.code(404).send({
            error: 'Catalog node not found',
          })
        }

        if (result === 'boundary') {
          return reply.code(409).send({
            error: 'Node is already at the boundary',
          })
        }

        return { reordered: true }
      },
    )
  }
