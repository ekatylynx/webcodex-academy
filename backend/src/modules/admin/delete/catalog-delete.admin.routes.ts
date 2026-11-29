import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../../db/data-source.js'

type DeleteKind
  = | 'volumes'
    | 'sections'
    | 'chapters'
    | 'quiz-categories'

interface Dependency {
  name: string
  sql: string
}

interface DeleteConfig {
  table: string
  dependencies: Dependency[]
}

const configs: Record<DeleteKind, DeleteConfig> = {
  'volumes': {
    table: 'volumes',
    dependencies: [
      {
        name: 'sections',
        sql: 'SELECT count(*)::int AS count FROM sections WHERE volume_id = $1',
      },
    ],
  },

  'sections': {
    table: 'sections',
    dependencies: [
      {
        name: 'chapters',
        sql: 'SELECT count(*)::int AS count FROM chapters WHERE section_id = $1',
      },
    ],
  },

  'chapters': {
    table: 'chapters',
    dependencies: [
      {
        name: 'childChapters',
        sql: 'SELECT count(*)::int AS count FROM chapters WHERE parent_id = $1',
      },
      {
        name: 'articles',
        sql: 'SELECT count(*)::int AS count FROM articles WHERE chapter_id = $1',
      },
    ],
  },

  'quiz-categories': {
    table: 'quiz_categories',
    dependencies: [
      {
        name: 'quizzes',
        sql: 'SELECT count(*)::int AS count FROM quizzes WHERE category_id = $1',
      },
    ],
  },
}

const ParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

type Result
  = | { status: 'deleted' }
    | { status: 'not_found' }
    | {
      status: 'blocked'
      dependencies: Record<string, number>
    }

async function deleteEmpty(
  kind: DeleteKind,
  id: string,
): Promise<Result> {
  const config = configs[kind]

  return AppDataSource.transaction(async (manager) => {
    // Блокируем удаляемый объект на время проверки.
    const rows = await manager.query(
      `SELECT id FROM ${config.table}
       WHERE id = $1 FOR UPDATE`,
      [id],
    ) as Array<{ id: string }>

    if (!rows[0]) {
      return { status: 'not_found' }
    }

    const counts: Record<string, number> = {}

    for (const dependency of config.dependencies) {
      const result = await manager.query(
        dependency.sql,
        [id],
      ) as Array<{ count: number }>

      counts[dependency.name] = result[0]?.count ?? 0
    }

    if (Object.values(counts).some(count => count > 0)) {
      return {
        status: 'blocked',
        dependencies: counts,
      }
    }

    await manager.query(
      `DELETE FROM ${config.table} WHERE id = $1`,
      [id],
    )

    return { status: 'deleted' }
  })
}

export const adminCatalogDeleteRoutes: FastifyPluginAsync
  = async (app) => {
    const kinds: DeleteKind[] = [
      'volumes',
      'sections',
      'chapters',
      'quiz-categories',
    ]

    for (const kind of kinds) {
      app.delete<{ Params: { id: string } }>(
        `/${kind}/:id`,
        {
          schema: {
            tags: ['Admin'],
            summary: `Delete empty ${kind}`,
            params: ParamsSchema,
          },
        },
        async (request, reply) => {
          let result: Result

          try {
            result = await deleteEmpty(
              kind,
              request.params.id,
            )
          }
          catch (error) {
            // Защита от конкурентного создания
            // дочерних элементов.
            if (
              (error as { code?: string }).code
              === '23503'
            ) {
              return reply.code(409).send({
                error: 'Entity is still referenced',
              })
            }

            throw error
          }

          if (result.status === 'not_found') {
            return reply.code(404).send({
              error: 'Entity not found',
            })
          }

          if (result.status === 'blocked') {
            return reply.code(409).send({
              error: 'Entity has dependencies',
              dependencies: result.dependencies,
            })
          }

          return { deleted: true }
        },
      )
    }
  }
