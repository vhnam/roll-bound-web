import { useQuery } from '@tanstack/react-query'
import { Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'

import { AppShellContainer, useSidebarCollapsed } from '#/app/shell'
import { SignOutContainer, sessionQueryOptions, useSignOut } from '#/features/auth'
import { Alert, AlertDescription, AlertTitle } from '#/shared/components/ui/alert'
import { Button } from '#/shared/components/ui/button'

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
  pendingComponent: Pending,
  errorComponent: SessionError,
})

function AuthedLayout() {
  const { userId, authUiStore } = Route.useRouteContext()
  const router = useRouter()
  // Rechecks the session on window focus. A failed background read keeps the data: an outage does not sign out.
  const session = useQuery({ ...sessionQueryOptions(), refetchOnMount: false })
  const signOutUnconfirmed = useStore(authUiStore, (state) => state.signOutUnconfirmed)
  // Above the conditional returns, so the choice survives the session screens and an account change.
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  // One call for the shell's menu item. The Account page button shares its pending state.
  const { submit, pending } = useSignOut({
    store: authUiStore,
    onSignedOut: () => void router.navigate({ to: '/auth/sign-in', replace: true }),
  })

  let screen: ReactNode
  if (signOutUnconfirmed) {
    screen = (
      <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center p-6">
        <Alert variant="destructive">
          <AlertTitle>Sign-out not confirmed</AlertTitle>
          <AlertDescription>
            <p>The server may still hold your session.</p>
            <SignOutContainer
              store={authUiStore}
              label="Try signing out again"
              onSignedOut={() => void router.navigate({ to: '/auth/sign-in', replace: true })}
            />
          </AlertDescription>
        </Alert>
      </main>
    )
  } else if (!session.data || session.data.user.id !== userId) {
    // Private content disappears before the navigation is complete.
    screen = <Pending />
  } else {
    // The key mounts the shell and the page again when the account changes.
    screen = (
      <AppShellContainer
        key={userId}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        user={session.data.user}
        signingOut={pending}
        onSignOut={() => void submit()}
      >
        <Outlet />
      </AppShellContainer>
    )
  }

  // The output is the second child in every case, so the same element stays mounted.
  return (
    <>
      {screen}
      <output className="sr-only">{pending ? 'Signing out…' : ''}</output>
    </>
  )
}

function Pending() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center p-6">
      <output className="text-sm text-muted-foreground">Checking your session</output>
    </main>
  )
}

function SessionError() {
  const router = useRouter()

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center p-6">
      <Alert variant="destructive">
        <AlertTitle>Could not check your session</AlertTitle>
        <AlertDescription>
          <Button variant="outline" size="sm" onClick={() => void router.invalidate()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    </main>
  )
}
