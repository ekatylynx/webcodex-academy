import { execFile, spawn } from 'node:child_process'
import { resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

let queue: Promise<void> = Promise.resolve()

export function serializeContentWrite<T>(
  operation: () => Promise<T>,
): Promise<T> {
  const result = queue.then(operation)

  queue = result.then(
    () => undefined,
    () => undefined,
  )

  return result
}

/**
 * Запускает импорт Markdown-статей через npm.
 *
 * Windows:
 *   cmd.exe /d /s /c "npm run sync:articles"
 *
 * Linux/macOS:
 *   npm run sync:articles
 */
async function runArticleSync(
  backendDir: string,
): Promise<void> {
  const isWindows = process.platform === 'win32'

  const command = isWindows
    ? (process.env.ComSpec || 'cmd.exe')
    : 'npm'

  const args = isWindows
    ? ['/d', '/s', '/c', 'npm run sync:articles']
    : ['run', 'sync:articles']

  console.log(
    '[content-sync] Starting article synchronization...',
  )

  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: backendDir,
      shell: false,
      stdio: 'inherit',
      windowsHide: true,
    })

    child.once('error', (error) => {
      reject(
        new Error(
          `Cannot start npm sync:articles: ${error.message}`,
        ),
      )
    })

    child.once('close', (code, signal) => {
      if (code === 0) {
        console.log(
          '[content-sync] Articles synchronized successfully',
        )

        resolvePromise()
        return
      }

      reject(
        new Error(
          `Article sync failed: exit code ${code}, `
          + `signal ${signal ?? 'none'}. `
          + 'See backend console for details.',
        ),
      )
    })
  })
}

/**
 * Обновляет локальную копию academy-content
 * из GitHub и импортирует Markdown в PostgreSQL.
 */

export async function syncLocalContent(): Promise<void> {
  const root = process.env.CONTENT_ROOT
  const branch = process.env.GITHUB_CONTENT_BRANCH

  if (!root || !branch) {
    throw new Error('Content sync configuration missing')
  }

  const backendDir = process.cwd()
  const contentDir = resolve(process.cwd(), root)

  console.log(
    `[content-sync] Content directory: ${contentDir}`,
  )

  // 1. Проверяем текущую Git-ветку.
  const currentBranch = await execFileAsync(
    'git',
    ['-C', contentDir, 'branch', '--show-current'],
  )

  if (currentBranch.stdout.trim() !== branch) {
    throw new Error(
      `Local branch does not match GitHub branch "${branch}"`,
    )
  }

  // 2. Проверяем отсутствие локальных изменений.
  const status = await execFileAsync(
    'git',
    [
      '-C',
      contentDir,
      'status',
      '--porcelain=v1',
      '--untracked-files=all',
    ],
  )

  if (status.stdout.trim()) {
    console.error(
      `[content-sync] Uncommitted files:\n${status.stdout}`,
    )

    const error = new Error(
      'Local content repository has uncommitted changes',
    ) as Error & { statusCode: number }

    error.statusCode = 409
    throw error
  }

  // 3. Получаем актуальное содержимое GitHub.
  console.log(
    `[content-sync] Pulling origin/${branch}...`,
  )

  await execFileAsync(
    'git',
    [
      '-C',
      contentDir,
      'pull',
      '--ff-only',
      'origin',
      branch,
    ],
    { timeout: 60_000 },
  )

  console.log(
    '[content-sync] Git repository updated successfully',
  )

  // 4. Импортируем статьи в PostgreSQL через npm.
  await runArticleSync(backendDir)
}
