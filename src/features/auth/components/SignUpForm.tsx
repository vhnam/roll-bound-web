import { Field, Form, type FormStore, type SubmitHandler } from '@formisch/react'

import { Button } from '#/shared/components/ui/button.tsx'
import { FieldGroup } from '#/shared/components/ui/field.tsx'
import { TextField } from '#/shared/components/ui/text-field.tsx'

import type { signUpSchema } from '../schema/auth.schema'

type SignUpFormProps = {
  form: FormStore<typeof signUpSchema>
  onSubmit: SubmitHandler<typeof signUpSchema>
  submitDisabled: boolean
}

export function SignUpForm({ form, onSubmit, submitDisabled }: SignUpFormProps) {
  return (
    // `method="post"`: a native submit before hydration must not put the password in the URL.
    <Form of={form} onSubmit={onSubmit} method="post">
      <FieldGroup>
        <Field of={form} path={['name']}>
          {(field) => (
            <TextField
              {...field.props}
              name="name"
              value={field.input}
              label="Name"
              type="text"
              autoComplete="name"
              error={field.errors?.[0]}
            />
          )}
        </Field>
        <Field of={form} path={['email']}>
          {(field) => (
            <TextField
              {...field.props}
              name="email"
              value={field.input}
              label="Email"
              type="email"
              autoComplete="email"
              error={field.errors?.[0]}
            />
          )}
        </Field>
        <Field of={form} path={['password']}>
          {(field) => (
            <TextField
              {...field.props}
              name="password"
              value={field.input}
              label="Password"
              type="password"
              autoComplete="new-password"
              error={field.errors?.[0]}
            />
          )}
        </Field>
        <Button type="submit" disabled={submitDisabled}>
          Create account
        </Button>
      </FieldGroup>
    </Form>
  )
}
