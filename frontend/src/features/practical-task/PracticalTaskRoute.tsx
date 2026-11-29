import { useAuthSession } from '../onboarding'
import { PracticalTaskPage } from './PracticalTaskPage'

export function PracticalTaskRoute() {
  const { authUserId, isPending } = useAuthSession()

  if (isPending) {
    return (
      <div role="status">
        Загрузка практического задания...
      </div>
    )
  }

  if (!authUserId) {
    return (
      <div role="alert">
        Для выполнения практических заданий
        необходимо авторизоваться.
      </div>

      
    )
  }

  return (
    <PracticalTaskPage
      key={authUserId}
      userKey={authUserId}
    />
  )
}
