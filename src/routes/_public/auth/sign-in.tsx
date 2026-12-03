import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { redirectSearchSchema } from '#/features/auth'
import { SignInPage } from '#/pages/auth/SignInPage'
import { toInternalPath } from '#/shared/lib/internal-path'

export const Route = createFileRoute('/_public/auth/sign-in')({
  validateSearch: redirectSearchSchema,
  head: () => ({ meta: [{ title: 'Sign in | Rollbound' }] }),
  component: SignInRoute,
})

function SignInRoute() {
  const { redirect } = Route.useSearch()
  const navigate = useNavigate()

  return (
    <SignInPage
      redirect={redirect}
      onSuccess={() => navigate({ href: toInternalPath(redirect) })}
    />
  )
}
