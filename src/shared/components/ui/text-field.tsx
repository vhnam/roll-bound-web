import * as React from 'react'

import { Field, FieldError, FieldLabel } from '#/shared/components/ui/field.tsx'
import { Input } from '#/shared/components/ui/input.tsx'

type TextFieldProps = Omit<React.ComponentProps<'input'>, 'id'> & {
  label: string
  error?: string
}

/** A label, an input and its error, linked with `for`, `aria-invalid` and `aria-describedby`. */
function TextField({ label, error, ...inputProps }: TextFieldProps) {
  const id = React.useId()
  const errorId = `${id}-error`

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}

export { TextField }
