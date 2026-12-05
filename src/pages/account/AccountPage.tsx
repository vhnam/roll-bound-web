import { useQuery } from '@tanstack/react-query'

import { SignOutContainer, meQueryOptions, type AuthUiStore } from '#/features/auth'
import { Alert, AlertDescription, AlertTitle } from '#/shared/components/ui/alert'
import { Button } from '#/shared/components/ui/button'

type AccountPageProps = {
  userId: string
  authUiStore: AuthUiStore
  onRetry: () => void
  onSignedOut: () => void
}

export function AccountPage({ userId, authUiStore, onRetry, onSignedOut }: AccountPageProps) {
  const me = useQuery(meQueryOptions(userId))

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Account</h1>
      {me.isError ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load your account</AlertTitle>
          <AlertDescription>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onRetry()
                void me.refetch()
              }}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : me.data ? (
        <dl className="grid gap-2 text-sm">
          <div>
            <dt className="text-muted-foreground">Name</dt>
            <dd>{me.data.name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd>{me.data.email}</dd>
          </div>
        </dl>
      ) : (
        <output className="text-sm text-muted-foreground">Loading your account</output>
      )}
      <SignOutContainer store={authUiStore} onSignedOut={onSignedOut} />
    </main>
  )
}
