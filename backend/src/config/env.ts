import process from 'node:process'
import 'dotenv/config'

const nodeEnv = process.env.NODE_ENV ?? 'development'
const port = Number(process.env.PORT ?? 5000)
const databaseUrl = process.env.DATABASE_URL
const corsOrigin = process.env.CORS_ORIGIN
const betterAuthUrl = process.env.BETTER_AUTH_URL
const betterAuthSecret = process.env.BETTER_AUTH_SECRET
const yandexAuthClienId = process.env.YANDEX_CLIENT_ID
const yandexAuthSecret = process.env.YANDEX_CLIENT_SECRET

if (!['development', 'test', 'production'].includes(nodeEnv)) {
  throw new Error('Invalid NODE_ENV')
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('Invalid PORT')
}

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required')
}

if (!corsOrigin) {
  throw new Error('CORS_ORIGIN is required')
}

if (!betterAuthUrl) {
  throw new Error('betterAuthUrl is required')
}

if (!betterAuthSecret) {
  throw new Error('betterAuthSecret is required')
}

if (!yandexAuthClienId) {
  throw new Error('yandexAuthClienId is required')
}

if (!yandexAuthSecret) {
  throw new Error('yandexAuthSecret is required')
}

export const env = {
  NODE_ENV: nodeEnv,
  HOST: process.env.HOST ?? '127.0.0.1',
  PORT: port,
  DATABASE_URL: databaseUrl,
  CORS_ORIGIN: corsOrigin,
  BETTER_AUTH_URL: betterAuthUrl,
  BETTER_AUTH_SECRET: betterAuthSecret,
  YANDEX_CLIENT_ID: yandexAuthClienId,
  YANDEX_CLIENT_SECRET: yandexAuthSecret,
  CONTENT_ROOT: process.env.CONTENT_ROOT ?? '../academy-content',
} as const
