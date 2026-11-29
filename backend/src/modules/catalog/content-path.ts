import path from 'node:path'
import process from 'node:process'
import { env } from '../../config/env.js'

const contentRoot = path.resolve(
  process.cwd(),
  env.CONTENT_ROOT,
)

export const articlesRoot = path.join(
  contentRoot,
  'articles',
)

/**
 * Преобразует относительный путь статьи
 * в путь внутри разрешённого каталога.
 */
export function resolveArticlePath(
  relativePath: string,
): string {
  const normalized = relativePath.replaceAll('\\', '/')

  const absolutePath = path.resolve(
    contentRoot,
    normalized,
  )

  const relative = path.relative(contentRoot, absolutePath)

  if (
    !relative
    || relative === '..'
    || relative.startsWith(`..${path.sep}`)
    || path.isAbsolute(relative)
    || !relative.startsWith(`articles${path.sep}`)
    || path.extname(relative) !== '.md'
  ) {
    throw new Error('Invalid article content path')
  }

  return absolutePath
}
