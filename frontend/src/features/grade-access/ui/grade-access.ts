
import type { Grade } from '@/features/onboarding'

export const BEGINNER_GUIDE_GRADES: readonly Grade[] = [
  'no_experience',
]

export function isGradeAllowed(
  grade: Grade | null,
  allowedGrades: readonly Grade[],
): boolean {
  return grade !== null && allowedGrades.includes(grade)
}
