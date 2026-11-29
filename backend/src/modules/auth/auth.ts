import { betterAuth } from 'better-auth'
import { genericOAuth } from 'better-auth/plugins'
import { PostgresDialect } from 'kysely'
import { Pool } from 'pg'

import { env } from '../../config/env.js'

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 5,
})

interface YandexProfile {
  id: string
  login?: string
  real_name?: string
  display_name?: string
  default_email?: string
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/auth',
  secret: env.BETTER_AUTH_SECRET,

  database: {
    dialect: new PostgresDialect({ pool }),
    type: 'postgres',
    schemaName: 'auth',
  },

  trustedOrigins: [env.BETTER_AUTH_URL],

  emailAndPassword: {
    enabled: false,
  },

  plugins: [
    genericOAuth({
      config: [
        {
          providerId: 'yandex',
          clientId: env.YANDEX_CLIENT_ID,
          clientSecret: env.YANDEX_CLIENT_SECRET,

          authorizationUrl:
            'https://oauth.yandex.ru/authorize',
          tokenUrl:
            'https://oauth.yandex.ru/token',

          scopes: ['login:email', 'login:info'],

          pkce: true,

          getUserInfo: async (tokens) => {
            const response = await fetch(
              'https://login.yandex.ru/info?format=json',
              {
                headers: {
                  Authorization: `OAuth ${tokens.accessToken}`,
                },
              },
            )

            if (!response.ok) {
              throw new Error('Yandex profile request failed')
            }

            const profile
              = (await response.json()) as YandexProfile

            if (!profile.id || !profile.default_email) {
              return null
            }

            return {
              id: profile.id,
              email: profile.default_email,
              name:
                profile.display_name
                ?? profile.real_name
                ?? profile.login
                ?? 'Пользователь',
              emailVerified: false,
            }
          },
        },
      ],
    }),
  ],
})
