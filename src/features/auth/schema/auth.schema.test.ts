import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import { signInSchema, signUpSchema } from './auth.schema'

const email = 'person@example.test'
const splitEmail = (partLength: number) =>
  `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(partLength)}.test`

describe('credential schemas', () => {
  it("normalizes o'brien@example.com and the name while preserving password whitespace and case", () => {
    const password = '  Mixed Case  '
    const input = { name: '  Test User  ', email: "  O'BRIEN@Example.COM  ", password }
    expect(v.parse(signInSchema, input)).toEqual({
      email: "o'brien@example.com",
      password,
    })
    expect(v.parse(signUpSchema, input)).toEqual({
      name: 'Test User',
      email: "o'brien@example.com",
      password,
    })
  })

  it.each([signInSchema, signUpSchema])(
    'matches the server email syntax and length limits',
    (schema) => {
      const valid = splitEmail(56)
      const overLimit = splitEmail(57)
      expect(valid).toHaveLength(254)
      expect(overLimit).toHaveLength(255)
      const input = { name: 'Test User', password: 'ordinary phrase' }
      expect(v.safeParse(schema, { ...input, email: valid }).success).toBe(true)
      for (const invalid of [
        overLimit,
        'invalid-email',
        'a..b@example.test',
        '.person@example.test',
      ]) {
        expect(v.safeParse(schema, { ...input, email: invalid }).success).toBe(false)
      }
    },
  )

  it.each([
    [0, false],
    [1, true],
    [128, true],
    [129, false],
  ])('applies the server sign-in password rule at length %d', (length, accepted) => {
    expect(v.safeParse(signInSchema, { email, password: 'x'.repeat(length) }).success).toBe(
      accepted,
    )
  })

  it.each([
    [7, false],
    [8, true],
    [128, true],
    [129, false],
  ])('applies the server sign-up password rule at length %d', (length, accepted) => {
    expect(
      v.safeParse(signUpSchema, { name: 'Test User', email, password: 'x'.repeat(length) }).success,
    ).toBe(accepted)
  })

  it.each(['', '    ', 'Test\0User'])('rejects a blank or NUL-containing name %j', (name) => {
    expect(v.safeParse(signUpSchema, { name, email, password: 'ordinary phrase' }).success).toBe(
      false,
    )
  })
})
