import { useState, type SyntheticEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useSearchParams } from 'react-router'

import {
  completeOnboarding,
  getUserProfile,
  profileQueryKey,
  type Grade,
  type Specialization,
} from './profile-api'
import { useAuthSession } from './use-auth-session'

import './onboarding.css'

const GRADE_OPTIONS: Array<{ value: Grade; title: string; description: string }> = [
  { value: 'no_experience', title: 'Нет опыта', description: 'Только начинаю знакомство с веб-разработкой' },
  { value: 'beginner', title: 'Начинающий', description: 'Знаком(а) с основами и пишу первые проекты' },
  { value: 'middle', title: 'Middle', description: 'Могу самостоятельно решать рабочие задачи' },
  { value: 'senior', title: 'Senior', description: 'Проектирую решения и помогаю другим разработчикам' },
]

const SPECIALIZATION_OPTIONS: Array<{ value: Specialization; title: string }> = [
  { value: 'undecided', title: 'Ещё не определился(-ась)' },
  { value: 'frontend', title: 'Frontend' },
  { value: 'backend', title: 'Backend' },
  { value: 'fullstack', title: 'Fullstack' },
]

function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return '/'
  }

  return value.startsWith('/onboarding') ? '/' : value
}

export function OnboardingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const { authUserId, isPending: sessionPending } = useAuthSession()
  const [grade, setGrade] = useState<Grade | null>(null)
  const [specialization, setSpecialization] = useState<Specialization | null>(null)

  const profile = useQuery({
    queryKey: profileQueryKey(authUserId),
    queryFn: getUserProfile,
    enabled: Boolean(authUserId),
    retry: false,
    staleTime: 30_000,
  })

  const save = useMutation({
    mutationFn: completeOnboarding,
    onSuccess: (data) => {
      queryClient.setQueryData(profileQueryKey(authUserId), data)
      navigate(safeNextPath(searchParams.get('next')), { replace: true })
    },
  })

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (!grade || !specialization || save.isPending) return
    save.mutate({ grade, specialization })
  }

  if (sessionPending) return <p role="status">Проверяем авторизацию…</p>
  if (!authUserId) return <p role="alert">Для заполнения профиля необходимо войти в аккаунт.</p>
  if (profile.isPending) return <p role="status">Загружаем профиль…</p>
  if (profile.isError) {
    return (
      <div role="alert">
        <p>Ошибка загрузки профиля: {profile.error.message}</p>
        <button type="button" onClick={() => void profile.refetch()}>Повторить</button>
      </div>
    )
  }
  if (profile.data.isComplete) {
    return <Navigate to={safeNextPath(searchParams.get('next'))} replace />
  }

  return (
    <main className="academy-onboarding">
      <h1>Расскажите о своём опыте</h1>
      <p className="academy-onboarding__intro">
        Ответы помогут подбирать материалы и объяснения. Это самооценка, а не экзамен:
        изменить подход к обучению можно будет позже.
      </p>

      <form onSubmit={handleSubmit}>
        <fieldset className="academy-onboarding__group" disabled={save.isPending}>
          <legend>Как оцениваете свои знания веб-разработки?</legend>
          {GRADE_OPTIONS.map((option) => (
            <label className="academy-onboarding__choice" key={option.value}>
              <input
                type="radio"
                name="grade"
                required
                value={option.value}
                checked={grade === option.value}
                onChange={() => setGrade(option.value)}
              />
              <span>
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="academy-onboarding__group" disabled={save.isPending}>
          <legend>Какое направление вам ближе?</legend>
          {SPECIALIZATION_OPTIONS.map((option) => (
            <label className="academy-onboarding__choice" key={option.value}>
              <input
                type="radio"
                name="specialization"
                required
                value={option.value}
                checked={specialization === option.value}
                onChange={() => setSpecialization(option.value)}
              />
              <span><strong>{option.title}</strong></span>
            </label>
          ))}
        </fieldset>

        {save.isError && <p role="alert">{save.error.message}</p>}
        <button className="academy-onboarding__submit" type="submit" disabled={!grade || !specialization || save.isPending}>
          {save.isPending ? 'Сохраняем…' : 'Продолжить обучение'}
        </button>
      </form>
    </main>
  )
}
