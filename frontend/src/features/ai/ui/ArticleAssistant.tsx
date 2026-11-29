import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import * as Dialog from '@radix-ui/react-dialog'
import ReactMarkdown from 'react-markdown'

import './article-assistant.css'

type Role = 'user' | 'assistant'
type Action = 'explain' | 'summary' | 'examples'

interface ChatMessage {
  id: string
  role: Role
  content: string
}

interface SelectionInfo {
  text: string
  left: number
  top: number
}

interface ArticleAssistantProps {
  articleId: string
  /** Необязательно: ID пользователя, чтобы разделять историю в одном браузере. */
  userKey?: string
  children: ReactNode
}

const MAX_MESSAGES = 16
const MAX_SELECTED_LENGTH = 2000
const MAX_USER_LENGTH = 3000

function loadHistory(key: string): ChatMessage[] {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return []
    const value: unknown = JSON.parse(stored)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is ChatMessage => (
      typeof item === 'object' && item !== null
      && typeof item.id === 'string'
      && (item.role === 'user' || item.role === 'assistant')
      && typeof item.content === 'string'
      && item.content.length <= 6000
    )).slice(-MAX_MESSAGES)
  } catch {
    return []
  }
}

function createMessage(role: Role, content: string): ChatMessage {
  return { id: crypto.randomUUID(), role, content }
}

function makePrompt(action: Action, selection: string): string {
  const instruction: Record<Action, string> = {
    explain: 'Объясни этот фрагмент простыми словами, разъясни термины и смысл.',
    summary: 'Сделай краткое саммари этого фрагмента: 2–4 основных тезиса.',
    examples: 'Покажи 1–2 практических примера использования идеи из фрагмента. Если уместно, используй JavaScript-код.',
  }

  return `${instruction[action]}\n\nВыделенный фрагмент статьи:\n«${selection}»`
}

/**
 * Публичный обёрточный компонент. key заставляет сбрасывать состояние
 * при переходе к другой статье, не смешивая истории разных UUID.
 */
export function ArticleAssistant(props: ArticleAssistantProps) {
  return (
    <ArticleAssistantSession
      key={`${props.userKey ?? 'local'}:${props.articleId}`}
      {...props}
    />
  )
}

function ArticleAssistantSession({
  articleId,
  userKey = 'local',
  children,
}: ArticleAssistantProps) {
  const storageKey = `academy:article-ai:v1:${userKey}:${articleId}`
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadHistory(storageKey))
  const [open, setOpen] = useState(false)
  const [selection, setSelection] = useState<SelectionInfo | null>(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const articleRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-MAX_MESSAGES)))
    } catch {
      // Storage может быть недоступен или заполнен; сам чат продолжит работать.
    }
  }, [messages, storageKey])

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, loading, open])

  const captureSelection = useCallback(() => {
    const current = window.getSelection()
    if (!current || current.isCollapsed || current.rangeCount === 0) {
      setSelection(null)
      return
    }

    const range = current.getRangeAt(0)
    const wrapper = articleRef.current
    if (!wrapper || !wrapper.contains(range.commonAncestorContainer)) {
      setSelection(null)
      return
    }

    const text = current.toString().replace(/\s+/g, ' ').trim().slice(0, MAX_SELECTED_LENGTH)
    const rect = range.getBoundingClientRect()
    if (!text || !rect.width || !rect.height) {
      setSelection(null)
      return
    }

    const width = Math.min(350, window.innerWidth - 16)
    const center = rect.left + rect.width / 2
    const left = Math.max(8, Math.min(center - width / 2, window.innerWidth - width - 8))
    const preferredTop = rect.top > 65 ? rect.top - 52 : rect.bottom + 10
    const top = Math.max(8, Math.min(preferredTop, window.innerHeight - 65))

    setSelection({ text, left, top })
  }, [])

  useEffect(() => {
    const dismiss = () => setSelection(null)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  async function sendMessage(text: string) {
    const content = text.trim().slice(0, MAX_USER_LENGTH)
    if (!content || loading) return

    const conversation = [...messages, createMessage('user', content)].slice(-MAX_MESSAGES)
    setMessages(conversation)
    setInput('')
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          articleId,
          messages: conversation.map(({ role, content: body }) => ({ role, content: body })),
        }),
      })

      const data: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const message = (
          data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ) ? data.error : `Ошибка HTTP ${response.status}`
        throw new Error(message)
      }

      if (!data || typeof data !== 'object' || !('answer' in data) || typeof data.answer !== 'string') {
        throw new Error('Сервер вернул неожиданный формат ответа.')
      }

      setMessages((previous) => [
        ...previous,
        createMessage('assistant', data.answer),
      ].slice(-MAX_MESSAGES))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось получить ответ.')
    } finally {
      setLoading(false)
    }
  }

  function handleAction(action: Action) {
    if (!selection || loading) return
    const prompt = makePrompt(action, selection.text)
    setSelection(null)
    window.getSelection()?.removeAllRanges()
    setOpen(true)
    void sendMessage(prompt)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(input)
  }

  function clearHistory() {
    if (loading) return
    setMessages([])
    setError('')
  }

  return (
    <>
      <div
        ref={articleRef}
        onPointerUp={captureSelection}
        onKeyUp={captureSelection}
        onTouchEnd={() => window.setTimeout(captureSelection, 0)}
      >
        {children}
      </div>

      {selection && createPortal(
        <div
          className="academy-ai-selection-menu"
          role="toolbar"
          aria-label="Действия с выделенным текстом"
          style={{ left: selection.left, top: selection.top }}
        >
          <button type="button" disabled={loading} onClick={() => handleAction('explain')}>
            Пояснить
          </button>
          <button type="button" disabled={loading} onClick={() => handleAction('summary')}>
            Саммари
          </button>
          <button type="button" disabled={loading} onClick={() => handleAction('examples')}>
            Примеры
          </button>
        </div>,
        document.body,
      )}

      <Dialog.Root open={open} onOpenChange={setOpen} modal={false}>
        <Dialog.Trigger asChild>
          <button type="button" className="academy-ai-fab">
            <span aria-hidden="true">✦</span> ИИ-помощник
          </button>
        </Dialog.Trigger>

        <Dialog.Portal>
          <Dialog.Content className="academy-ai-panel" aria-describedby={undefined}>
            <header className="academy-ai-panel-header">
              <Dialog.Title className="academy-ai-panel-title">ИИ-помощник</Dialog.Title>
              <div className="academy-ai-header-actions">
                <button type="button" onClick={clearHistory} disabled={loading || messages.length === 0}>
                  Очистить
                </button>
                <Dialog.Close asChild>
                  <button type="button" aria-label="Закрыть чат">✕</button>
                </Dialog.Close>
              </div>
            </header>

            <div className="academy-ai-messages" aria-live="polite" aria-busy={loading}>
              {messages.length === 0 && (
                <p className="academy-ai-hint">
                  Выделите текст статьи и выберите действие — или задайте свой вопрос ниже.
                </p>
              )}

              {messages.map((message) => (
                <div key={message.id} className={`academy-ai-message academy-ai-message--${message.role}`}>
                  <div className="academy-ai-message-author">
                    {message.role === 'user' ? 'Вы' : 'ИИ-помощник'}
                  </div>
                  {message.role === 'assistant' ? (
                    <div className="academy-ai-markdown"><ReactMarkdown skipHtml>{message.content}</ReactMarkdown></div>
                  ) : (
                    <p className="academy-ai-user-text">{message.content}</p>
                  )}
                </div>
              ))}
              {loading && <p className="academy-ai-hint">Готовлю ответ…</p>}
              <div ref={bottomRef} />
            </div>

            {error && <p className="academy-ai-error" role="alert">{error}</p>}

            <form className="academy-ai-composer" onSubmit={submit}>
              <label htmlFor={`academy-ai-input-${articleId}`}>Вопрос по статье</label>
              <textarea
                id={`academy-ai-input-${articleId}`}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Спросите об этом материале…"
                rows={2}
                maxLength={MAX_USER_LENGTH}
                disabled={loading}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void sendMessage(input)
                  }
                }}
              />
              <button type="submit" disabled={loading || !input.trim()}>
                {loading ? 'Отвечаю…' : 'Отправить'}
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
