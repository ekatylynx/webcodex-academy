import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildApp } from '../../app.js'
import { AppDataSource } from '../../db/data-source.js'
import { Article } from './entities/article.entity.js'

test('Catalog API', async (t) => {
  await AppDataSource.initialize()

  const app = await buildApp()

  t.after(async () => {
    await app.close()
    await AppDataSource.destroy()
  })

  await t.test('GET /api/volumes returns 200', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/volumes',
    })

    assert.equal(response.statusCode, 200)
    assert.ok(Array.isArray(response.json()))
  })

  await t.test('Unknown volume returns 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/volumes/nonexistent-volume',
    })

    assert.equal(response.statusCode, 404)
  })

  await t.test('Invalid article ID returns 400', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/articles/not-a-uuid',
    })

    assert.equal(response.statusCode, 400)
  })

  await t.test('Unknown article returns 404', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/articles/00000000-0000-4000-8000-000000000001',
    })

    assert.equal(response.statusCode, 404)
  })

  await t.test('Published article returns Markdown', async () => {
    const article = await AppDataSource
      .getRepository(Article)
      .findOneBy({
        slug: 'variables',
        status: 'published',
      })

    assert.ok(article, 'Test article variables must exist')

    const response = await app.inject({
      method: 'GET',
      url: `/api/articles/${article.id}`,
    })

    assert.equal(response.statusCode, 200)
    assert.equal(response.json().slug, 'variables')
    assert.match(response.json().content, /Переменные/)
  })
})
