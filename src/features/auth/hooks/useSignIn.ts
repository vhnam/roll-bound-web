import { signIn } from '../api/auth.api'
import { useCredentialSubmit } from './useCredentialSubmit'

export const useSignIn = (callbacks: Parameters<typeof useCredentialSubmit>[1]) =>
  useCredentialSubmit(signIn, callbacks)
