import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'

import { signOut } from '../api/auth.api'
import { privateQueriesOf } from '../queries/private-queries'
import { sessionQueryOptions } from '../queries/session.queries'
import type { AuthUiStore } from '../store/auth-ui.store'
import type { PublicSession } from '../types/session'

type SignOutOptions = { store: AuthUiStore; onSignedOut: () => void }

/**
 * Signs out once at a time. Only a 204 response confirms the revocation: the session query gets `null`
 * and `onSignedOut` runs. Any failure or timeout sets the unconfirmed flag and does not navigate.
 */
export function useSignOut({ store, onSignedOut }: SignOutOptions) {
  const queryClient = useQueryClient()
  const running = useRef(false)
  const { queryKey } = sessionQueryOptions()
  const currentUserId = () => queryClient.getQueryData<PublicSession | null>(queryKey)?.user.id

  const mutation = useMutation({
    mutationFn: async () => {
      const userId = currentUserId()
      if (userId) await queryClient.cancelQueries(privateQueriesOf(userId))
      await signOut()
    },
    // No automatic replay. The user retries.
    retry: false,
    gcTime: 0,
    networkMode: 'always',
  })

  async function submit() {
    if (running.current) return
    running.current = true
    try {
      await mutation.mutateAsync()
    } catch {
      store.getState().setSignOutUnconfirmed(true)
      const userId = currentUserId()
      if (userId) {
        const filters = privateQueriesOf(userId)
        await queryClient.cancelQueries(filters)
        queryClient.removeQueries(filters)
      }
      running.current = false
      return
    }
    try {
      // An older session read must not restore the session after the 204.
      await queryClient.cancelQueries({ queryKey, exact: true })
      // The session events remove the private data and tell the other tabs.
      queryClient.setQueryData(queryKey, null)
    } finally {
      running.current = false
    }
    onSignedOut()
  }

  return { submit, pending: mutation.isPending }
}
