import { toast } from '#/shared/components/ui/toast.tsx'

import { AuthFailureMessage, type AuthFailure } from '../constants/auth.constants'

export function showAuthFailure(failure: AuthFailure) {
  toast.close()
  toast.add({ title: AuthFailureMessage[failure], type: 'error', priority: 'high' })
}
