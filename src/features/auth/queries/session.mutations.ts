import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

import { signOut } from '../api/auth.api'
import { AuthFailureMessage, type AuthFailure } from '../constants/auth.constants'
import type { AuthUiStore } from '../store/auth-ui.store'
import type { Session } from '../types/session'
import { privateQueriesOf } from './private-queries'
import { sessionQueryOptions } from './session.queries'

/**
 * Holds only a failure code. An Axios error holds the request body in `config.data`, thus the
 * password, so it never leaves `toAuthFailure`.
 */
export class AuthFailureError extends Error {
  constructor(readonly failure: AuthFailure) {
    super(failure)
  }
}

function toAuthFailure(error: unknown): AuthFailure {
  if (!isAxiosError(error)) return 'TRANSPORT'
  const code: unknown = error.response?.data?.code
  return typeof code === 'string' && Object.hasOwn(AuthFailureMessage, code) && code !== 'TRANSPORT'
    ? (code as AuthFailure)
    : 'TRANSPORT'
}

/**
 * Sign-in and sign-up. `request` takes no input, so the mutation cache never holds the credentials.
 * Stores the session after the server accepts them. A failure is always an `AuthFailureError`.
 */
export function useCredentialMutation(request: () => Promise<Session>) {
  const queryClient = useQueryClient()
  const { queryKey } = sessionQueryOptions()

  return useMutation({
    mutationFn: async () => {
      let session: Session
      try {
        session = await request()
      } catch (error) {
        throw new AuthFailureError(toAuthFailure(error))
      }
      try {
        // An older session read must not replace this session.
        await queryClient.cancelQueries({ queryKey })
      } catch {
        // Not a sign-in failure. The session is written below.
      }
      queryClient.setQueryData(queryKey, session)
    },
    // No automatic replay of credentials, also while the browser is offline.
    retry: false,
    gcTime: 0,
    networkMode: 'always',
  })
}

// One key for every sign-out control. The router's QueryClient holds the shared state.
export const signOutMutationKey = ['auth', 'sign-out'] as const

/**
 * Only a 204 response confirms the revocation: the session query gets `null`. Any failure or timeout
 * sets the unconfirmed flag and removes the private data. The mutation is pending until this is done.
 */
export function useSignOutMutation(store: AuthUiStore) {
  const queryClient = useQueryClient()
  const { queryKey } = sessionQueryOptions()
  const currentUserId = () => queryClient.getQueryData<Session | null>(queryKey)?.user.id

  return useMutation({
    mutationKey: signOutMutationKey,
    mutationFn: async () => {
      try {
        const userId = currentUserId()
        if (userId) await queryClient.cancelQueries(privateQueriesOf(userId))
        await signOut()
      } catch (error) {
        store.getState().setSignOutUnconfirmed(true)
        const userId = currentUserId()
        if (userId) {
          const filters = privateQueriesOf(userId)
          await queryClient.cancelQueries(filters)
          queryClient.removeQueries(filters)
        }
        throw error
      }
      // An older session read must not restore the session after the 204.
      await queryClient.cancelQueries({ queryKey, exact: true })
      // The session events remove the private data and tell the other tabs.
      queryClient.setQueryData(queryKey, null)
    },
    // No automatic replay. The user retries.
    retry: false,
    gcTime: 0,
    networkMode: 'always',
  })
}
