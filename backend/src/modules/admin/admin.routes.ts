import type { FastifyPluginAsync } from 'fastify'

import { requireAdmin } from './admin.guard.js'
import { adminArticleOrderRoutes } from './catalog-order/article-order.routes.js'
import { adminCatalogOrderRoutes } from './catalog-order/catalog-order.routes.js'
import { adminCatalogRoutes } from './catalog.admin.routes.js'
import { adminArticleDeleteRoutes } from './delete/articles-delete.admin.routes.js'
import { adminCatalogDeleteRoutes } from './delete/catalog-delete.admin.routes.js'
import { adminQuizDeleteRoutes } from './delete/quizzes-delete.admin.routes.js'

export const adminRoutes: FastifyPluginAsync
  = async (app) => {
    app.addHook('preHandler', requireAdmin)

    app.get('/me', async () => ({
      isAdmin: true,
    }))

    await app.register(adminCatalogRoutes)
    await app.register(adminCatalogOrderRoutes)
    await app.register(adminArticleOrderRoutes)
    await app.register(adminCatalogDeleteRoutes)
    await app.register(adminArticleDeleteRoutes)
    await app.register(adminQuizDeleteRoutes)
  }
