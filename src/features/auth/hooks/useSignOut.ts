import { useIsMutating, useQueryClient } from '@tanstack/react-query'

import { signOutMutationKey, useSignOutMutation } from '../queries/session.mutations'
import type { AuthUiStore } from '../store/auth-ui.store'

type SignOutOptions = { store: AuthUiStore; onSignedOut: () => void }

/**
 * Signs out once at a time, for all controls that use the same QueryClient. `onSignedOut` runs only
 * after a confirmed revocation, and only for the control that sent the request.
 */
export function useSignOut({ store, onSignedOut }: SignOutOptions) {
  const queryClient = useQueryClient()
  const pending = useIsMutating({ mutationKey: signOutMutationKey }) > 0
  const { mutateAsync } = useSignOutMutation(store)

  async function submit() {
    if (queryClient.isMutating({ mutationKey: signOutMutationKey }) > 0) return
    try {
      await mutateAsync()
    } catch {
      // The mutation set the unconfirmed flag. The user retries.
      return
    }
    onSignedOut()
  }

  return { submit, pending }
}
