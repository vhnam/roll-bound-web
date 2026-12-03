import { Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'

import { sessionQueryOptions } from '#/features/auth'
import { Alert, AlertDescription, AlertTitle } from '#/shared/components/ui/alert'
import { Button } from '#/shared/components/ui/button'

// Private pages: rendered in the browser only, so the server HTML holds no private data.
export const Route = createFileRoute('/_authed')({
  ssr: false,
  pendingMs: 0,
  beforeLoad: async ({ context, location }) => {
    // `networkMode: 'always'`: an offline read fails at once and does not stay paused.
    // A response that is not valid throws in `getSession`. Only a successful `null` means anonymous.
    const session = await context.queryClient.fetchQuery({
      ...sessionQueryOptions(),
      networkMode: 'always',
    })
    if (session === null) {
      throw redirect({ to: '/auth/sign-in', search: { redirect: location.href }, replace: true })
    }
    return { userId: session.user.id }
  },
  component: Outlet,
  pendingComponent: Pending,
  errorComponent: SessionError,
})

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
