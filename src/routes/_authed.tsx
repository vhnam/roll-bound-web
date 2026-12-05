import { createFileRoute, redirect } from '@tanstack/react-router'

import { AuthedLayoutContainer, SessionErrorContainer, SessionPending } from '#/app/authed'
import { sessionQueryOptions } from '#/features/auth'

// The read that caused a navigation is not repeated. An invalidated query is always read again.
const GUARD_SESSION_STALE_MS = 5_000

// Private pages: rendered in the browser only, so the server HTML holds no private data.
export const Route = createFileRoute('/_authed')({
  ssr: false,
  pendingMs: 0,
  beforeLoad: async ({ context, location }) => {
    // A response that is not valid throws in `getSession`. Only a successful `null` means anonymous.
    const session = await context.queryClient.fetchQuery({
      ...sessionQueryOptions(),
      staleTime: GUARD_SESSION_STALE_MS,
    })
    if (session === null) {
      throw redirect({ to: '/auth/sign-in', search: { redirect: location.href }, replace: true })
    }
    return { userId: session.user.id }
  },
  component: AuthedLayout,
  pendingComponent: SessionPending,
  errorComponent: SessionErrorContainer,
})

function AuthedLayout() {
  const { userId, authUiStore } = Route.useRouteContext()
  return <AuthedLayoutContainer userId={userId} authUiStore={authUiStore} />
}
