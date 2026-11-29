import process from 'node:process'
import { Sandbox } from 'e2b'
import postcss from 'postcss'

export interface VerificationCheck {
  id: string
  title: string
  passed: boolean
  message: string
}

export interface VerificationResult {
  passed: boolean
  checks: VerificationCheck[]
}

const EXPECTED_CHECKS = ['visible', 'background', 'text', 'radius', 'hover'] as const
const MAX_CSS_LENGTH = 16_000

/**
 * Reject unsupported CSS features before uploading it to an isolated runner.
 * This is a task-level input policy, NOT a sandbox security boundary.
 */
export function validateSubmittedCss(source: string): void {
  if (!source.trim() || source.length > MAX_CSS_LENGTH) {
    throw new Error('CSS must be 1–16000 characters')
  }
  const ast = postcss.parse(source, { from: 'styles.css' })
  ast.walkAtRules((rule) => {
    if (rule.name.toLowerCase() === 'import') {
      throw new Error('CSS @import is not allowed in this task')
    }
  })
  ast.walkDecls((decl) => {
    if (/url\s*\(/i.test(decl.value)) {
      throw new Error('CSS url() is not allowed in this task')
    }
  })
}

// Trusted HTML mimics the locked React App.js. User-editable content is a
// SEPARATE CSS file, never interpolated into HTML or a shell command.
const TEST_HTML = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8" />
<link rel="stylesheet" href="./styles.css" /></head>
<body><main class="demo"><h2>Профиль сотрудника</h2>
<p>Оформи кнопку через styles.css.</p>
<button class="btn" type="button">Сохранить</button>
</main></body></html>`

// This source is written by the backend and executed exclusively inside E2B.
const PLAYWRIGHT_TEST = `import { chromium } from 'playwright'
const checks = []
function check(id, title, passed, message) {
  checks.push({ id, title, passed, message: passed ? 'Выполнено' : message })
}
const browser = await chromium.launch({ headless: true })
try {
  const context = await browser.newContext({ viewport: { width: 900, height: 600 } })
  const page = await context.newPage()
  await page.route('**/*', async route => {
    if (route.request().url().startsWith('file://')) await route.continue()
    else await route.abort()
  })
  await page.goto('file:///app/exercise.html', { waitUntil: 'load', timeout: 8000 })
  const button = page.getByRole('button', { name: 'Сохранить' })
  const visible = await button.isVisible()
  check('visible', 'Кнопка видима', visible, 'Кнопка должна отображаться')
  const computed = visible ? await button.evaluate(el => {
    const style = getComputedStyle(el)
    return {
      background: style.backgroundColor,
      text: style.color,
      radius: style.borderTopLeftRadius,
    }
  }) : { background: '', text: '', radius: '' }
  check('background', 'Синий фон', visible && computed.background === 'rgb(37, 99, 235)', 'Нужен фон #2563eb')
  check('text', 'Белый текст', visible && computed.text === 'rgb(255, 255, 255)', 'Нужен белый цвет текста')
  check('radius', 'Скругление 8px', visible && computed.radius === '8px', 'Нужно скругление 8px')
  let hover = false
  if (visible) {
    try {
      await button.hover({ timeout: 2500 })
      hover = (await button.evaluate(el => getComputedStyle(el).backgroundColor)) === 'rgb(29, 78, 216)'
    } catch { hover = false }
  }
  check('hover', 'Изменение фона при наведении', hover, 'При наведении нужен фон #1d4ed8')
  console.log('RESULT_JSON=' + JSON.stringify(checks))
} finally { await browser.close() }
`

function parseResult(stdout: string): VerificationResult {
  const line = stdout.split(/\r?\n/).find(text => text.startsWith('RESULT_JSON='))
  if (!line)
    throw new Error('Runner returned no verification results')
  const parsed: unknown = JSON.parse(line.slice('RESULT_JSON='.length))
  if (!Array.isArray(parsed) || parsed.length !== EXPECTED_CHECKS.length) {
    throw new Error('Runner returned an invalid number of checks')
  }

  const checks = parsed.map((item, index): VerificationCheck => {
    if (
      !item || typeof item !== 'object'
      || item.id !== EXPECTED_CHECKS[index]
      || typeof item.title !== 'string'
      || typeof item.passed !== 'boolean'
      || typeof item.message !== 'string'
    ) {
      throw new Error('Runner returned malformed verification data')
    }
    return { id: item.id, title: item.title, passed: item.passed, message: item.message.slice(0, 300) }
  })

  return { checks, passed: checks.every(check => check.passed) }
}

/**
 * A fresh, short-lived microVM for EVERY submission.
 * No backend environment variables, credentials or user details are copied in.
 * Fails CLOSED when E2B is not configured or unavailable.
 */
export async function verifyButtonStyles(css: string): Promise<VerificationResult> {
  validateSubmittedCss(css)
  if (!process.env.E2B_API_KEY) {
    throw new Error('Isolated Playwright runner is not configured: E2B_API_KEY')
  }

  const sandbox = await Sandbox.create(process.env.E2B_PLAYWRIGHT_TEMPLATE || 'playwright-chromium')
  try {
    await sandbox.files.write('/app/exercise.html', TEST_HTML)
    await sandbox.files.write('/app/styles.css', css)
    await sandbox.files.write('/app/verify-button.mjs', PLAYWRIGHT_TEST)
    const result = await sandbox.commands.run(
      'PLAYWRIGHT_BROWSERS_PATH=0 node verify-button.mjs',
      { cwd: '/app', timeoutMs: 20_000 },
    )
    if (result.exitCode !== 0) {
      throw new Error('Isolated browser verification failed')
    }
    return parseResult(result.stdout)
  }
  finally {
    await sandbox.kill().catch(() => undefined)
  }
}
