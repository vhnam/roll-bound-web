import { useForm, type SubmitHandler } from '@formisch/react'

import { SignUpForm } from '../components/SignUpForm'
import { useHydrated } from '../hooks/useHydrated'
import { useSignUp } from '../hooks/useSignUp'
import { signUpSchema } from '../schema/auth.schema'
import { showAuthFailure } from './showAuthFailure'

export function SignUpContainer({ onSuccess }: { onSuccess: () => void }) {
  const form = useForm({
    schema: signUpSchema,
    initialInput: { name: '', email: '', password: '' },
  })
  const submit = useSignUp({ onSuccess, onFailure: showAuthFailure })
  const hydrated = useHydrated()

  const handleSubmit: SubmitHandler<typeof signUpSchema> = async (values) => {
    await submit(values)
  }

  return (
    <SignUpForm
      form={form}
      onSubmit={handleSubmit}
      submitDisabled={!hydrated || form.isSubmitting}
    />
  )
}
