import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  SandpackCodeEditor,
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  useSandpack,
} from '@codesandbox/sandpack-react'
import { Link } from 'react-router'

import './practical-task.css'

const TASK_ID = 'react-button-styles'
const CSS_FILE = '/styles.css'

type PracticeTask = {
  id: string
  version: number
  title: string
  track: string
  difficulty: string
  description: string
  requirements: string[]
  editableFile: string
  files: Record<string, { code: string; readOnly: boolean }>
}
type VerificationCheck = { id: string; title: string; passed: boolean; message: string }
type AttemptResult = {
  attemptId: string
  status: 'passed' | 'failed'
  checks: VerificationCheck[]
  aiStatus: 'ready' | 'unavailable'
  aiReport: string | null
}
type ChatMessage = { role: 'user' | 'assistant'; content: string }

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const raw = await response.text()
  let parsed: unknown
  try { parsed = JSON.parse(raw) as unknown } catch { parsed = null }
  if (!response.ok) {
    const error = parsed && typeof parsed === 'object' && 'error' in parsed
      ? String(parsed.error)
      : `HTTP ${response.status}`
    throw new Error(error)
  }
  return parsed as T
}

function readStoredText(key: string, fallback: string): string {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}
function readStoredChat(key: string): ChatMessage[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is ChatMessage =>
      item && typeof item === 'object'
      && (item.role === 'user' || item.role === 'assistant')
      && typeof item.content === 'string'
      && item.content.length <= 2_000,
    ).slice(-8)
  } catch { return [] }
}
function storeValue(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Storage is optional */ }
}

function PracticeWorkspace({ task, userKey }: { task: PracticeTask; userKey: string }) {
  const client = useQueryClient()
  const { sandpack } = useSandpack()
  const css = sandpack.files[CSS_FILE]?.code ?? ''
  const storageNamespace = `academy:practice:${userKey}:${task.id}:v${task.version}`
  const draftKey = `${storageNamespace}:css`
  const chatKey = `${storageNamespace}:chat`
  const [dialogOpen, setDialogOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>(() => readStoredChat(chatKey))
  const [submittedSource, setSubmittedSource] = useState<string | null>(null)

  useEffect(() => { storeValue(draftKey, css) }, [draftKey, css])
  useEffect(() => { storeValue(chatKey, JSON.stringify(messages.slice(-8))) }, [chatKey, messages])

  const checking = useMutation({
    mutationFn: async (source: string) => jsonRequest<AttemptResult>(
      `/api/practice/tasks/${task.id}/submit`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: task.version, files: { [CSS_FILE]: source } }),
      },
    ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['practice', 'report'] })
    },
  })

  const asking = useMutation({
    mutationFn: async (conversation: ChatMessage[]) => jsonRequest<{ answer: string }>(
      `/api/practice/tasks/${task.id}/ai/help`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: task.version, files: { [CSS_FILE]: css }, messages: conversation }),
      },
    ),
    onSuccess: (result, conversation) => {
      setMessages([...conversation, { role: 'assistant', content: result.answer }].slice(-8))
    },
  })

  function submitSolution() {
    if (checking.isPending) return
    setSubmittedSource(css)
    checking.mutate(css)
  }
  function askMentor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!question.trim() || asking.isPending) return
    const next: ChatMessage[] = [
      ...messages,
      { role: 'user', content: question.trim().slice(0, 2_000) },
    ].slice(-8)
    setMessages(next)
    setQuestion('')
    asking.mutate(next)
  }
  function resetCode() {
    if (checking.isPending) return
    sandpack.updateFile(CSS_FILE, task.files[CSS_FILE]?.code ?? '')
    checking.reset()
    setSubmittedSource(null)
    try { localStorage.removeItem(draftKey) } catch { /* optional */ }
  }

  const currentAttempt = checking.data && submittedSource === css ? checking.data : null

  return (
    <div className="practical-task__content">
      <aside className="practical-task__instructions">
        <h2>Условие задания</h2>
        <p>{task.description}</p>
        <ol>{task.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}</ol>
        <p className="practical-task__hint">
          Изменяй только <code>{task.editableFile}</code>. Компонент App.js доступен для чтения.
          Итоговый зачёт выставляет сервер после независимой проверки.
        </p>
        <button type="button" className="practical-task__secondary" onClick={() => setDialogOpen(!dialogOpen)}>
          {dialogOpen ? 'Скрыть ИИ-наставника' : 'Спросить ИИ-наставника'}
        </button>
        <p className="practical-task__hint">
          Вопрос и текущий CSS отправляются стороннему ИИ-провайдеру Groq. Не вводи секреты компании.
        </p>
      </aside>

      <section className="practical-task__work" aria-label="Рабочее место">
        <div className="practical-task__work-head"><h2>Редактор и предпросмотр</h2><span>Live Preview</span></div>
        <div className="practical-task__sandpack">
          <SandpackLayout>
            <SandpackCodeEditor showTabs showLineNumbers showInlineErrors showRunButton={false} />
            <SandpackPreview showOpenInCodeSandbox={false} showOpenNewtab={false} showNavigator={false} />
          </SandpackLayout>
        </div>
        <div className="practical-task__actions">
          <button type="button" className="practical-task__primary" disabled={checking.isPending} onClick={submitSolution}>
            {checking.isPending ? 'Проверяем в изолированной среде…' : 'Проверить и отправить решение'}
          </button>
          <button type="button" className="practical-task__secondary" disabled={checking.isPending} onClick={resetCode}>
            Сбросить код
          </button>
          <Link to="/practice/report">Мой отчёт</Link>
        </div>
        {checking.isError && <p role="alert" className="practical-task__error">{checking.error.message}</p>}
        {checking.data && !currentAttempt && <p role="status">Код изменился после проверки. Этот результат относится к ранее отправленной версии.</p>}
        {currentAttempt && (
          <section className="practical-task__checks" aria-live="polite">
            <h3>{currentAttempt.status === 'passed' ? 'Задание зачтено' : 'Есть замечания'}</h3>
            <ul>{currentAttempt.checks.map((check) => (
              <li key={check.id} className={check.passed ? 'passed' : 'failed'}>
                <span aria-hidden="true">{check.passed ? '✓' : '✕'}</span>
                <div><strong>{check.title}</strong><p>{check.message}</p></div>
              </li>
            ))}</ul>
            {currentAttempt.aiReport && (
              <section className="practical-task__ai-report"><h4>Разбор ИИ-наставника</h4>
                <p style={{ whiteSpace: 'pre-wrap' }}>{currentAttempt.aiReport}</p>
              </section>
            )}
            {currentAttempt.aiStatus !== 'ready' && <p>Проверка сохранена; текстовый разбор ИИ сейчас недоступен.</p>}
          </section>
        )}
      </section>

      {dialogOpen && (
        <aside className="practical-task__mentor" aria-label="ИИ-наставник">
          <h2>ИИ-наставник</h2>
          <p>Я учитываю требования задания и текущую версию твоего CSS. Могу объяснять ошибки и подсказывать следующий шаг.</p>
          <div className="practical-task__messages" aria-live="polite">
            {messages.length === 0 && <p>Попробуй спросить: «Почему у кнопки не меняется фон при hover?»</p>}
            {messages.map((message, index) => (
              <div key={index} className="practical-task__message">
                <strong>{message.role === 'user' ? 'Вы' : 'Наставник'}</strong>
                <p style={{ whiteSpace: 'pre-wrap' }}>{message.content}</p>
              </div>
            ))}
          </div>
          <form onSubmit={askMentor}>
            <label htmlFor="practice-mentor-question">Вопрос</label>
            <textarea id="practice-mentor-question" rows={3} maxLength={2000} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Спроси про свой код…" />
            <div className="practical-task__actions">
              <button type="submit" className="practical-task__primary" disabled={asking.isPending || !question.trim()}>
                {asking.isPending ? 'ИИ отвечает…' : 'Отправить'}
              </button>
              <button type="button" className="practical-task__secondary" onClick={() => setMessages([])}>Очистить чат</button>
            </div>
          </form>
          {asking.isError && <p role="alert" className="practical-task__error">{asking.error.message} Попробуй повторить вопрос.</p>}
        </aside>
      )}
    </div>
  )
}

/**
 * userKey must be the current Better Auth user id (from the existing frontend session).
 * It scopes browser-only drafts/chat across accounts. Backend independently resolves users.id.
 */
export function PracticalTaskPage({ userKey }: { userKey: string }) {
  const taskQuery = useQuery({
    queryKey: ['practice', 'task', TASK_ID],
    queryFn: () => jsonRequest<PracticeTask>(`/api/practice/tasks/${TASK_ID}`),
    staleTime: 60_000,
  })
  if (taskQuery.isPending) return <p role="status">Загрузка задания…</p>
  if (taskQuery.isError) return <p role="alert">{taskQuery.error.message}</p>
  const task = taskQuery.data
  return <PracticeTaskLoaded key={`${task.id}@${task.version}:${userKey}`} task={task} userKey={userKey} />
}

function PracticeTaskLoaded({ task, userKey }: { task: PracticeTask; userKey: string }) {
  const draftKey = `academy:practice:${userKey}:${task.id}:v${task.version}:css`
  const files = useMemo(() => ({
    ...task.files,
    [CSS_FILE]: { code: readStoredText(draftKey, task.files[CSS_FILE]?.code ?? ''), readOnly: false },
  }), [task, draftKey])
  return (
    <main className="practical-task">
      <header className="practical-task__header">
        <div className="practical-task__eyebrow">{task.track} · {task.difficulty}</div>
        <h1>{task.title}</h1>
        <p>Практическое задание · результат сохраняется в PostgreSQL</p>
      </header>
      <SandpackProvider
        template="react"
        files={files}
        options={{ activeFile: CSS_FILE, visibleFiles: ['/App.js', CSS_FILE], recompileMode: 'delayed', recompileDelay: 400 }}
      >
        <PracticeWorkspace task={task} userKey={userKey} />
      </SandpackProvider>
    </main>
  )
}

