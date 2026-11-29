
import {
  Link,
  Navigate,
  Outlet,
  useLocation,
} from 'react-router'

import type { Grade } from '@/features/onboarding'

import { isGradeAllowed } from './grade-access'
import { useGradeProfile } from './useGradeProfile'

interface GradeGateProps {
  allowedGrades: readonly Grade[]
  redirectTo?: string
}

export function GradeGate({
  allowedGrades,
  redirectTo = '/',
}: GradeGateProps) {
  const location = useLocation()

  const {
    authUserId,
    sessionPending,
    profile,
  } = useGradeProfile()

  // 1. Проверяем авторизацию.
  if (sessionPending) {
    return (
      <p role="status">
        Проверяем авторизацию...
      </p>
    )
  }

  // 2. Анонимному пользователю
  // страница недоступна.
  if (!authUserId) {
    return <Navigate to={redirectTo} replace />
  }

  // 3. Ожидаем профиль из PostgreSQL.
  if (profile.isPending) {
    return (
      <p role="status">
        Проверяем уровень знаний...
      </p>
    )
  }

  // 4. Не разрешаем доступ при ошибке API.
  if (profile.isError) {
    return (
      <div role="alert">
        <p>Не удалось проверить уровень знаний.</p>

        <button
          type="button"
          onClick={() => void profile.refetch()}
        >
          Повторить
        </button>

        <Link to="/">На главную</Link>
      </div>
    )
  }

  // 5. Если анкета не заполнена,
  // сначала отправляем на onboarding.
  if (!profile.data.isComplete) {
    const next =
      location.pathname +
      location.search +
      location.hash

    const params = new URLSearchParams({ next })

    return (
      <Navigate
        to={`/onboarding?${params.toString()}`}
        replace
      />
    )
  }

  // 6. Проверяем разрешённые грейды.
  if (
    !isGradeAllowed(
      profile.data.grade,
      allowedGrades,
    )
  ) {
    return <Navigate to={redirectTo} replace />
  }

  // 7. Доступ разрешён.
  return <Outlet />
}
