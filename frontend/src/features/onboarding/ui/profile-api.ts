export type Grade = 'no_experience' | 'beginner' | 'middle' | 'senior'
export type Specialization = 'undecided' | 'frontend' | 'backend' | 'fullstack'

export interface UserProfile {
  id: string
  grade: Grade | null
  specialization: Specialization | null
  isComplete: boolean
  completedAt: string | null
}

export interface OnboardingInput {
  grade: Grade
  specialization: Specialization
}

export const profileQueryKey = (authUserId: string | null) =>
  ['me', 'profile', authUserId] as const

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null)
    const error = data && typeof data === 'object' && 'error' in data
      ? String(data.error)
      : `HTTP ${response.status}`

    throw new Error(error)
  }

  return response.json() as Promise<T>
}

export async function getUserProfile(): Promise<UserProfile> {
  return readJson<UserProfile>(await fetch('/api/me/profile', {
    credentials: 'same-origin',
    cache: 'no-store',
  }))
}

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<UserProfile> {
  return readJson<UserProfile>(await fetch('/api/me/onboarding', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }))
}
