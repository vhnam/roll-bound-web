import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { redirectSearchSchema } from '#/features/auth'
import { SignUpPage } from '#/pages/auth/SignUpPage'
import { toInternalPath } from '#/shared/lib/internal-path'

export const Route = createFileRoute('/_public/auth/sign-up')({
  validateSearch: redirectSearchSchema,
  head: () => ({ meta: [{ title: 'Create account | Rollbound' }] }),
  component: SignUpRoute,
})

function SignUpRoute() {
  const { redirect } = Route.useSearch()
  const navigate = useNavigate()

  return (
    <SignUpPage
      redirect={redirect}
      onSuccess={() => navigate({ href: toInternalPath(redirect) })}
    />
  )
}
