import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router'

import { getUserProfile, profileQueryKey } from './profile-api'
import { useAuthSession } from './use-auth-session'

/** Place as a parent layout route for the application, including /onboarding. */
export function OnboardingGate() {
  const location = useLocation()
  const { authUserId, isPending: sessionPending } = useAuthSession()

  const profile = useQuery({
    queryKey: profileQueryKey(authUserId),
    queryFn: getUserProfile,
    enabled: Boolean(authUserId),
    retry: false,
    staleTime: 30_000,
  })

  // Avoid a redirect loop; the onboarding page checks its own session and state.
  if (location.pathname === '/onboarding') {
    return <Outlet />
  }

  if (sessionPending) {
    return <p role="status">Проверяем авторизацию…</p>
  }

  // Anonymous visitors keep the existing behavior of public pages and auth guards.
  if (!authUserId) {
    return <Outlet />
  }

  if (profile.isPending) {
    return <p role="status">Загружаем профиль…</p>
  }

  if (profile.isError) {
    return (
      <div role="alert">
        <p>Не удалось загрузить профиль: {profile.error.message}</p>
        <button type="button" onClick={() => void profile.refetch()}>
          Повторить
        </button>
      </div>
    )
  }

  if (!profile.data.isComplete) {
    const next = location.pathname + location.search + location.hash
    const query = new URLSearchParams({ next })
    return <Navigate to={`/onboarding?${query.toString()}`} replace />
  }

  return <Outlet />
}
