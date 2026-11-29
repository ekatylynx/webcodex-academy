import type { FastifyRequest } from 'fastify'

import { AppDataSource } from '../../db/data-source.js'
import { getCurrentSession } from '../auth/session.js'
import { User } from './entities/user.entity.js'

/**
 * Возвращает внутреннего пользователя платформы.
 * Если сессии нет — возвращает null.
 */
export async function getCurrentUser(
  request: FastifyRequest,
): Promise<User | null> {
  const session = await getCurrentSession(request)

  if (!session) {
    return null
  }

  const repository = AppDataSource.getRepository(User)

  const identity = {
    authProvider: 'yandex',
    authSubject: session.user.id,
  }

  await repository
    .createQueryBuilder()
    .insert()
    .into(User)
    .values({
      ...identity,
      displayName: session.user.name || null,
    })
    .orIgnore()
    .execute()

  const user = await repository.findOneBy(identity)

  if (!user) {
    throw new Error('Failed to resolve application user')
  }

  return user
}
