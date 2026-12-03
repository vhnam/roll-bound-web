import * as v from 'valibot'

import { apiClient } from '#/shared/api/client'

import { publicSessionSchema, publicUserSchema } from '../schema/session.schema'
import type { PublicSession } from '../types/session'

export type SignUpInput = { name: string; email: string; password: string }
export type SignInInput = { email: string; password: string }

export async function signUp(input: SignUpInput, signal?: AbortSignal) {
  const { data } = await apiClient.post<PublicSession>('/api/auth/web/sign-up', input, { signal })
  return data
}

export async function signIn(input: SignInInput, signal?: AbortSignal) {
  const { data } = await apiClient.post<PublicSession>('/api/auth/web/sign-in', input, { signal })
  return data
}

const sessionResponseSchema = v.nullable(publicSessionSchema)

/**
 * `null` means anonymous. A transport failure or a response that is not valid throws.
 * The error is a plain `Error` with a fixed message: a `ValiError` holds the input, and the router logs errors.
 */
export async function getSession(signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/api/auth/session', { signal })
  const result = v.safeParse(sessionResponseSchema, data)
  if (!result.success) throw new Error('The session response is not valid.')
  return result.output
}

export async function getMe(signal?: AbortSignal) {
  const { data } = await apiClient.get<unknown>('/api/me', { signal })
  const result = v.safeParse(publicUserSchema, data)
  if (!result.success) throw new Error('The user response is not valid.')
  return result.output
}

/** The contract is 204. Any other status rejects, so a page from a proxy never confirms the revocation. */
export async function signOut(signal?: AbortSignal) {
  await apiClient.post('/api/auth/sign-out', undefined, {
    signal,
    validateStatus: (status) => status === 204,
  })
}
