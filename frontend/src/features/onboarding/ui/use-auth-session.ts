import { authClient } from '@/shared/auth/client'

export function useAuthSession() {
  const { data, isPending } = authClient.useSession()

  return {
    authUserId: data?.user?.id ?? null,
    isPending,
  }
}
