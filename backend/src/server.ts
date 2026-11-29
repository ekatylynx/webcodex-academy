import process from 'node:process'
import { buildApp } from './app.js'
import { env } from './config/env.js'
import { AppDataSource } from './db/data-source.js'

// Объявляем простой роут
/*
fastify.get('/', async (request: any, reply: any) => {
  reply.type('application/json').code(200)
  return { hello: 'world' }
  // return { hello: 'world', framework: 'Fastify' };
});
*/

// Запускаем сервер
async function start(): Promise<void> {
  await AppDataSource.initialize()

  const app = await buildApp()

  app.addHook('onClose', async () => {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy()
    }
  })

  try {
    await app.listen({
      host: env.HOST,
      port: env.PORT,
    })
  }
  catch (error) {
    app.log.error(error)
    await app.close()
    process.exitCode = 1
  }
}

start().catch((error: unknown) => {
  console.error('Failed to start server:', error)
  process.exitCode = 1
})
