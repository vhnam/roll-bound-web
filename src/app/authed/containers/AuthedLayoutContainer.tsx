import { useQuery } from '@tanstack/react-query'
import { Outlet, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'

import { AppShellContainer, useSidebarCollapsed } from '#/app/shell'
import {
  SignOutContainer,
  sessionQueryOptions,
  useSignOut,
  type AuthUiStore,
} from '#/features/auth'
import { Alert, AlertDescription, AlertTitle } from '#/shared/components/ui/alert'

import { CenteredScreen } from '../components/CenteredScreen'
import { SessionPending } from '../components/SessionPending'

type AuthedLayoutContainerProps = {
  userId: string
  authUiStore: AuthUiStore
}

export function AuthedLayoutContainer({ userId, authUiStore }: AuthedLayoutContainerProps) {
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
      <CenteredScreen>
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
      </CenteredScreen>
    )
  } else if (!session.data || session.data.user.id !== userId) {
    // Private content disappears before the navigation is complete.
    screen = <SessionPending />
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
