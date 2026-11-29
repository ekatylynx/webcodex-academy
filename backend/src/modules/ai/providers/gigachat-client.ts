import { randomUUID } from 'node:crypto'
import process from 'node:process'

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface OAuthResponse {
  access_token?: string
  /** GigaChat examples have used both Unix seconds and Unix milliseconds. */
  expires_at?: number
}

interface CompletionResponse {
  choices?: Array<{ message?: { content?: string | null } }>
}

type ErrorStage = 'oauth' | 'completion' | 'transport' | 'configuration'

/** Safe to log: contains no credentials, tokens, prompt text or provider response body. */
export class GigaChatError extends Error {
  readonly stage: ErrorStage
  readonly providerStatus: number | null
  readonly transportCode: string | null

  constructor(stage: ErrorStage, providerStatus: number | null, message: string, transportCode: string | null = null) {
    super(message)
    this.name = 'GigaChatError'
    this.stage = stage
    this.providerStatus = providerStatus
    this.transportCode = transportCode
  }
}

const OAUTH_URL = 'https://ngw.devices.sberbank.ru:9443/api/v2/oauth'
const COMPLETIONS_URL = 'https://api.giga.chat/v1/chat/completions'
const USER_AGENT = 'WebCodex-Learning-Platform/1.0'
const DEFAULT_MODEL = 'GigaChat-2'
const TOKEN_SAFETY_MARGIN_MS = 60_000
const TOKEN_FALLBACK_TTL_MS = 25 * 60_000

let cachedToken: { token: string, expiresAtMs: number } | null = null
let pendingTokenRequest: Promise<string> | null = null
let activeCompletions = 0

export function isGigaChatConfigured(): boolean {
  return Boolean(process.env.GIGACHAT_SECRET_KEY?.trim())
}

function authKey(): string {
  const key = process.env.GIGACHAT_SECRET_KEY?.trim()
  if (!key)
    throw new GigaChatError('configuration', null, 'GIGACHAT_SECRET_KEY is not configured')
  // The dashboard may display either the raw Base64 value or `Basic <value>`.
  return key.replace(/^Basic\s+/i, '').trim()
}

function scope(): string {
  const value = process.env.GIGACHAT_SCOPE?.trim() || 'GIGACHAT_API_PERS'
  if (!['GIGACHAT_API_PERS', 'GIGACHAT_API_B2B', 'GIGACHAT_API_CORP'].includes(value)) {
    throw new GigaChatError('configuration', null, 'Invalid GIGACHAT_SCOPE')
  }
  return value
}

function expiresAtMs(raw: number | undefined, nowMs: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return nowMs + TOKEN_FALLBACK_TTL_MS
  }
  // A number under 1e12 is in Unix seconds, otherwise Unix milliseconds.
  return raw < 1_000_000_000_000 ? raw * 1000 : raw
}

async function requestAccessToken(): Promise<string> {
  let response: Response
  try {
    response = await fetch(OAUTH_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authKey()}`,
        'RqUID': randomUUID(),
        'Accept': 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': USER_AGENT,
      },
      body: new URLSearchParams({ scope: scope() }),
      signal: AbortSignal.timeout(15_000),
    })
    // console.log('BOBA BOBA BOBAAAA!', await response.json())
  }
  catch (error) {
    if (error instanceof GigaChatError)
      throw error
    throw new GigaChatError('transport', null, isTimeout(error)
      ? 'GigaChat OAuth timed out'
      : 'Unable to reach GigaChat OAuth', transportErrorCode(error))
  }

  if (!response.ok) {
    // Never log the body: gateways sometimes echo parts of request headers.
    throw new GigaChatError('oauth', response.status, `GigaChat OAuth HTTP ${response.status}`)
  }

  let payload: OAuthResponse
  try {
    payload = await response.json() as OAuthResponse
  }
  catch {
    throw new GigaChatError('oauth', 502, 'Invalid GigaChat OAuth JSON')
  }

  if (typeof payload.access_token !== 'string' || !payload.access_token) {
    throw new GigaChatError('oauth', 502, 'No access_token in GigaChat OAuth response')
  }

  const nowMs = Date.now()
  const expires = expiresAtMs(payload.expires_at, nowMs)
  if (expires <= nowMs + TOKEN_SAFETY_MARGIN_MS) {
    throw new GigaChatError('oauth', 502, 'GigaChat OAuth returned an expired token')
  }

  cachedToken = { token: payload.access_token, expiresAtMs: expires }
  return payload.access_token
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAtMs - TOKEN_SAFETY_MARGIN_MS > Date.now()) {
    return cachedToken.token
  }
  // Reuse a single OAuth request for simultaneous callers.
  if (!pendingTokenRequest) {
    pendingTokenRequest = requestAccessToken().finally(() => {
      pendingTokenRequest = null
    })
  }
  return pendingTokenRequest
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

/** Only short machine-readable transport codes, never error messages or URLs. */
function transportErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object')
    return null
  const object = error as { code?: unknown, cause?: unknown }
  if (typeof object.code === 'string' && /^[A-Z0-9_]{2,80}$/.test(object.code)) {
    return object.code
  }
  return object.cause && object.cause !== error ? transportErrorCode(object.cause) : null
}

function completionLimit(): number {
  const value = Number(process.env.GIGACHAT_MAX_CONCURRENT || '1')
  return Number.isSafeInteger(value) && value >= 1 && value <= 10 ? value : 1
}

/**
 * A small in-process concurrency cap. For multiple backend replicas use a
 * distributed limiter/queue; this does not implement a global provider quota.
 */
export async function callGigaChat(
  messages: AiChatMessage[],
  maxTokens: number,
): Promise<string> {
  if (!isGigaChatConfigured()) {
    throw new GigaChatError('configuration', null, 'GIGACHAT_SECRET_KEY is not configured')
  }
  if (!messages.length || messages.some(message => !message.content.trim())) {
    throw new GigaChatError('configuration', null, 'Empty AI message')
  }
  if (messages.filter(message => message.role === 'system').length > 1
    || (messages.some(message => message.role === 'system') && messages[0]?.role !== 'system')) {
    throw new GigaChatError('configuration', null, 'System message must be first and unique')
  }
  if (activeCompletions >= completionLimit()) {
    throw new GigaChatError('completion', 429, 'GigaChat concurrent request limit reached')
  }

  activeCompletions++
  try {
    const model = process.env.GIGACHAT_MODEL?.trim() || DEFAULT_MODEL
    const body = JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      stream: false,
      // Do not specify temperature and top_p: GigaChat recommends defaults.
    })

    // console.log(body)

    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await accessToken()
      let response: Response
      try {
        response = await fetch(COMPLETIONS_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': USER_AGENT,
          },
          signal: AbortSignal.timeout(45_000),
          body,
        })
        // console.log('BOBA BIBA', JSON.stringify(await response.json(), null, 2), response.status)
      }
      catch (error) {
        throw new GigaChatError('transport', isTimeout(error) ? 504 : 502, isTimeout(error) ? 'GigaChat completion timed out' : 'Unable to reach GigaChat API', transportErrorCode(error))
      }

      // Access token may have been invalidated earlier than expires_at.
      // Refresh exactly once; do not retry arbitrary or non-idempotent failures.
      if (response.status === 401 && attempt === 0) {
        cachedToken = null
        continue
      }
      if (!response.ok) {
        throw new GigaChatError('completion', response.status, `GigaChat completion HTTP ${response.status}`)
      }

      let result: CompletionResponse
      try {
        result = await response.json() as CompletionResponse
      }
      catch {
        throw new GigaChatError('completion', 502, 'Invalid GigaChat completion JSON')
      }
      const answer = result.choices?.[0]?.message?.content?.trim()
      if (!answer)
        throw new GigaChatError('completion', 502, 'GigaChat returned an empty answer')
      return answer.slice(0, 7_000)
    }
    throw new GigaChatError('completion', 401, 'GigaChat token rejected after refresh')
  }
  finally {
    activeCompletions--
  }
}

export function getGigaChatHttpError(error: unknown): { status: 429 | 502 | 503 | 504, error: string } {
  if (!(error instanceof GigaChatError)) {
    return { status: 502, error: 'ИИ-наставник временно недоступен.' }
  }
  if (error.providerStatus === 429) {
    return { status: 429, error: 'ИИ сейчас занят или превышен лимит обращений. Повторите позже.' }
  }
  if (error.stage === 'configuration' || error.stage === 'oauth'
    || error.providerStatus === 401 || error.providerStatus === 403 || error.providerStatus === 402) {
    return { status: 503, error: 'ИИ-провайдер не настроен или его квота недоступна.' }
  }
  if (error.providerStatus === 504) {
    return { status: 504, error: 'ИИ не успел ответить. Повторите запрос.' }
  }
  return { status: 502, error: 'ИИ-наставник временно недоступен.' }
}
