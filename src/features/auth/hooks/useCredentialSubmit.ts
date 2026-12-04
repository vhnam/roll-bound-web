import { useRouter } from '@tanstack/react-router'
import { useRef } from 'react'

import type { AuthFailure } from '../constants/auth.constants'
import { AuthFailureError, useCredentialMutation } from '../queries/session.mutations'
import type { Session } from '../types/session'

type CredentialCallbacks = {
  onSuccess: () => void
  onFailure: (failure: AuthFailure) => void
}

/**
 * Sends credentials once and invalidates the router, then calls `onSuccess`. The mutation stores the session.
 * Only a failure of the request gives `onFailure`. A duplicate call gives neither callback.
 */
export function useCredentialSubmit<TInput>(
  request: (input: TInput) => Promise<Session>,
  { onSuccess, onFailure }: CredentialCallbacks,
) {
  const router = useRouter()
  // Input of the running request. It is also the guard against a second submit.
  const pending = useRef<TInput | undefined>(undefined)

  // No variables: the mutation cache never holds the credentials.
  const mutation = useCredentialMutation(() => request(pending.current as TInput))

  async function submit(input: TInput) {
    if (pending.current !== undefined) return
    pending.current = input
    let failure: AuthFailure | undefined
    try {
      await mutation.mutateAsync()
      // The server accepted the credentials: the user is signed in, whatever happens next.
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
