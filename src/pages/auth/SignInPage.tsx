import { Link } from '@tanstack/react-router'

import { SignInContainer } from '#/features/auth'

type SignInPageProps = { redirect: string | undefined; onSuccess: () => void }

export function SignInPage({ redirect, onSuccess }: SignInPageProps) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <SignInContainer onSuccess={onSuccess} />
      <p className="text-sm text-muted-foreground">
        No account?{' '}
        <Link to="/auth/sign-up" search={{ redirect }} className="underline">
          Create one
        </Link>
      </p>
    </main>
  )
}
