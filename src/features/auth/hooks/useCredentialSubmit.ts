import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { isAxiosError } from 'axios'
import { useRef } from 'react'

import { AuthFailureMessage, type AuthFailure } from '../constants/auth.constants'
import { sessionQueryOptions } from '../queries/session.queries'
import type { PublicSession } from '../types/session'

/**
 * Holds only a failure code. An Axios error holds the request body in `config.data`, thus the
 * password, so it never leaves `toAuthFailure`.
 */
class AuthFailureError extends Error {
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

type CredentialCallbacks = {
  onSuccess: () => void
  onFailure: (failure: AuthFailure) => void
}

/**
 * Sends credentials once, stores the session and invalidates the router, then calls `onSuccess`.
 * Only a failure of the request gives `onFailure`. A duplicate call gives neither callback.
 */
export function useCredentialSubmit<TInput>(
  request: (input: TInput) => Promise<PublicSession>,
  { onSuccess, onFailure }: CredentialCallbacks,
) {
  const queryClient = useQueryClient()
  const router = useRouter()
  // Input of the running request. It is also the guard against a second submit.
  const pending = useRef<TInput | undefined>(undefined)

  const mutation = useMutation({
    // No variables: the mutation cache never holds the credentials.
    mutationFn: async () => {
      try {
        return await request(pending.current as TInput)
      } catch (error) {
        throw new AuthFailureError(toAuthFailure(error))
      }
    },
    // No automatic replay of credentials, also while the browser is offline.
    retry: false,
    gcTime: 0,
    networkMode: 'always',
  })

  async function submit(input: TInput) {
    if (pending.current !== undefined) return
    pending.current = input
    let failure: AuthFailure | undefined
    try {
      const session = await mutation.mutateAsync()
      // The server accepted the credentials: the user is signed in, whatever happens next.
      const { queryKey } = sessionQueryOptions()
      try {
        // An older session read must not replace this session.
        await queryClient.cancelQueries({ queryKey })
      } catch {
        // Not a sign-in failure. The session is written below.
      }
      queryClient.setQueryData(queryKey, session)
      try {
        await router.invalidate()
      } catch {
        // The navigation loads the routes again.
      }
    } catch (error) {
      failure = error instanceof AuthFailureError ? error.failure : 'TRANSPORT'
    } finally {
      // Detaches the result from this hook. The cache never holds the credentials.
      mutation.reset()
      pending.current = undefined
    }
    if (failure) onFailure(failure)
    else onSuccess()
  }

  return submit
}
