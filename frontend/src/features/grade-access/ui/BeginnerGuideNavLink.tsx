
import { Link } from 'react-router'

import { BEGINNER_GUIDE_GRADES, isGradeAllowed } from './grade-access'
import { useGradeProfile } from './useGradeProfile'

export function BeginnerGuideNavLink() {
  const {
    authUserId,
    sessionPending,
    profile,
  } = useGradeProfile()

  if (
    sessionPending ||
    !authUserId ||
    !profile.data?.isComplete
  ) {
    return null
  }

  if (
    !isGradeAllowed(
      profile.data.grade,
      BEGINNER_GUIDE_GRADES,
    )
  ) {
    return null
  }

  return (
    <Link className="nav-link" to="/learn/getting-started">
      С чего начать?
    </Link>
  )
}
