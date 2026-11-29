
import { useQuery } from '@tanstack/react-query'

import {
  useAuthSession,
  getUserProfile,
  profileQueryKey,
} from '@/features/onboarding'

export function useGradeProfile() {
  const {
    authUserId,
    isPending: sessionPending,
  } = useAuthSession()

  const profile = useQuery({
    queryKey: profileQueryKey(authUserId),
    queryFn: getUserProfile,
    enabled: Boolean(authUserId),
    retry: false,
    staleTime: 30_000,
  })

  return {
    authUserId,
    sessionPending,
    profile,
  }
}
