import * as v from 'valibot'

import { EMAIL_MAX_LENGTH, PasswordLength } from '../constants/auth.constants'

// Zod 4 email pattern, as in the server. Valibot `email()` rejects addresses such as o'brien@example.com.
const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/

const emailSchema = v.pipe(
  v.string(),
  v.trim(),
  v.toLowerCase(),
  v.maxLength(EMAIL_MAX_LENGTH, 'Enter a valid email address.'),
  v.regex(EMAIL_PATTERN, 'Enter a valid email address.'),
)

// The server never trims or changes a password.
const passwordMaxMessage = `Use at most ${PasswordLength.MAX} characters.`

export const signInSchema = v.object({
  email: emailSchema,
  password: v.pipe(
    v.string(),
    v.nonEmpty('Enter your password.'),
    v.maxLength(PasswordLength.MAX, passwordMaxMessage),
  ),
})

export const signUpSchema = v.object({
  name: v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty('Enter your name.'),
    // PostgreSQL cannot store a NUL character.
    v.check((name) => !name.includes('\0'), 'The name has a character that is not allowed.'),
  ),
  email: emailSchema,
  password: v.pipe(
    v.string(),
    v.minLength(PasswordLength.MIN, `Use at least ${PasswordLength.MIN} characters.`),
    v.maxLength(PasswordLength.MAX, passwordMaxMessage),
  ),
})

/** `redirect` is a string or nothing. TanStack Router would parse `?redirect=1` as a number. */
export const redirectSearchSchema = v.object({
  redirect: v.fallback(v.optional(v.string()), undefined),
})
