import { Link } from '@tanstack/react-router'

import { SignUpContainer } from '#/features/auth'

type SignUpPageProps = { redirect: string | undefined; onSuccess: () => void }

export function SignUpPage({ redirect, onSuccess }: SignUpPageProps) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Create account</h1>
      <SignUpContainer onSuccess={onSuccess} />
      <p className="text-sm text-muted-foreground">
        Have an account?{' '}
        <Link to="/auth/sign-in" search={{ redirect }} className="underline">
          Sign in
        </Link>
      </p>
    </main>
  )
}
