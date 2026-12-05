import { useForm, type SubmitHandler } from '@formisch/react'

import { SignInForm } from '../components/SignInForm'
import { useHydrated } from '../hooks/useHydrated'
import { useSignIn } from '../hooks/useSignIn'
import { signInSchema } from '../schema/auth.schema'
import { showAuthFailure } from './showAuthFailure'

export function SignInContainer({ onSuccess }: { onSuccess: () => void }) {
  const form = useForm({ schema: signInSchema, initialInput: { email: '', password: '' } })
  const submit = useSignIn({ onSuccess, onFailure: showAuthFailure })
  const hydrated = useHydrated()

  const handleSubmit: SubmitHandler<typeof signInSchema> = async (values) => {
    await submit(values)
  }

  return (
    <SignInForm
      form={form}
      onSubmit={handleSubmit}
      submitDisabled={!hydrated || form.isSubmitting}
    />
  )
}
