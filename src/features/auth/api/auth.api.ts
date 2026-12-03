import { apiClient } from '#/shared/api/client'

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

/** `null` means anonymous. A transport failure throws. */
export async function getSession(signal?: AbortSignal) {
  const { data } = await apiClient.get<PublicSession | null>('/api/auth/session', { signal })
  return data
}

export async function signOut(signal?: AbortSignal) {
  await apiClient.post('/api/auth/sign-out', undefined, { signal })
}
