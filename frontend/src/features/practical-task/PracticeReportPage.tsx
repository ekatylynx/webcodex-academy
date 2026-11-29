import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import './practical-task.css'

interface Check { id: string; title: string; passed: boolean; message: string }
interface Attempt {
  id: string
  taskId: string
  version: number
  status: 'checking' | 'passed' | 'failed' | 'error'
  submittedFiles: Record<string, string>
  checks: Check[]
  codeSha256: string
  hintsUsed: number
  aiReport: string | null
  aiStatus: string
  submittedAt: string
  checkedAt: string | null
}
interface Report { passedTasks: number; attempts: Attempt[] }

async function fetchReport(): Promise<Report> {
  const response = await fetch('/api/practice/report')
  if (!response.ok) throw new Error(`Не удалось загрузить отчёт: HTTP ${response.status}`)
  return response.json() as Promise<Report>
}

export function PracticeReportPage() {
  const report = useQuery({ queryKey: ['practice', 'report'], queryFn: fetchReport })
  if (report.isPending) return <main className="practical-task"><p>Загружаем отчёт…</p></main>
  if (report.isError) return <main className="practical-task"><p role="alert">{report.error.message}</p></main>
  return (
    <main className="practical-task">
      <header className="practical-task__header">
        <h1>Мой отчёт по практике</h1>
        <p>Зачтено уникальных заданий: <strong>{report.data.passedTasks}</strong></p>
        <Link to="/practice/react/button-styles">Вернуться к заданию</Link>
      </header>
      {report.data.attempts.length === 0 && <p>Пока нет отправленных решений.</p>}
      <div className="practical-task__report-list">
        {report.data.attempts.map((attempt) => (
          <article key={attempt.id} className="practical-task__attempt">
            <h2>{attempt.taskId} · версия {attempt.version}</h2>
            <p><strong>{attempt.status === 'passed' ? 'Зачтено' : attempt.status === 'failed' ? 'Не зачтено' : attempt.status === 'checking' ? 'Проверяется' : 'Ошибка проверки'}</strong>
              {' · '}{new Date(attempt.submittedAt).toLocaleString('ru-RU')}</p>
            <p>Запросов к ИИ-наставнику по этому заданию на момент сдачи: {attempt.hintsUsed}</p>
            {attempt.checks.length > 0 && (
              <ul>{attempt.checks.map((check) => (
                <li key={check.id}>{check.passed ? '✓' : '✕'} {check.title}: {check.message}</li>
              ))}</ul>
            )}
            {attempt.aiReport && (
              <section><h3>Разбор ИИ</h3><p style={{ whiteSpace: 'pre-wrap' }}>{attempt.aiReport}</p></section>
            )}
            <details><summary>Посмотреть отправленный CSS</summary>
              <pre><code>{attempt.submittedFiles['/styles.css'] ?? ''}</code></pre>
            </details>
          </article>
        ))}
      </div>
    </main>
  )
}
