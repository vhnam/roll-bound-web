import { createFileRoute, useRouter } from '@tanstack/react-router'

import { AccountPage } from '#/pages/account/AccountPage'

export const Route = createFileRoute('/_authed/account')({
  head: () => ({ meta: [{ title: 'Account | Rollbound' }] }),
  component: AccountRoute,
})

function AccountRoute() {
  const { userId } = Route.useRouteContext()
  const router = useRouter()

  return <AccountPage userId={userId} onRetry={() => void router.invalidate()} />
}
