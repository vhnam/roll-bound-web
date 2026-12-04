import { createFileRoute, useRouter } from '@tanstack/react-router'

import { AccountPage } from '#/pages/account/AccountPage'

export const Route = createFileRoute('/_authed/account')({
  staticData: { pageName: 'Account' },
  head: () => ({ meta: [{ title: 'Account | Rollbound' }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const { userId, authUiStore } = Route.useRouteContext()
  const router = useRouter()

  return (
    <AccountPage
      userId={userId}
      authUiStore={authUiStore}
      onRetry={() => void router.invalidate()}
      onSignedOut={() => void router.navigate({ to: '/auth/sign-in', replace: true })}
    />
  )
}
