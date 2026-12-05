import { signUp } from '../api/auth.api'
import { useCredentialSubmit } from './useCredentialSubmit'

export const useSignUp = (callbacks: Parameters<typeof useCredentialSubmit>[1]) =>
  useCredentialSubmit(signUp, callbacks)
