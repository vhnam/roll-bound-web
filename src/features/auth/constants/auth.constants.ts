export const AuthErrorCode = {
  INVALID_INPUT: 'INVALID_INPUT',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  ORIGIN_DENIED: 'ORIGIN_DENIED',
  RATE_LIMITED: 'RATE_LIMITED',
  AUTH_UNAVAILABLE: 'AUTH_UNAVAILABLE',
} as const
export type AuthErrorCode = (typeof AuthErrorCode)[keyof typeof AuthErrorCode]

/** Same limits as the server DTOs. */
export const PasswordLength = { MIN: 8, MAX: 128 } as const
export const EMAIL_MAX_LENGTH = 254

/** Error codes that the credential routes return, and `TRANSPORT` for any other failure. */
export const AuthFailureMessage = {
  [AuthErrorCode.INVALID_INPUT]: 'Some details are not valid. Check the form and try again.',
  [AuthErrorCode.INVALID_CREDENTIALS]: 'The email or password is incorrect.',
  [AuthErrorCode.EMAIL_TAKEN]: 'An account with this email already exists.',
  [AuthErrorCode.ORIGIN_DENIED]:
    'The request was blocked for security reasons. Reload the page and try again.',
  [AuthErrorCode.RATE_LIMITED]: 'Too many attempts. Wait a minute and try again.',
  [AuthErrorCode.AUTH_UNAVAILABLE]: 'The service is unavailable right now. Try again later.',
  TRANSPORT: 'Could not reach the server. Check your connection and try again.',
} as const
export type AuthFailure = keyof typeof AuthFailureMessage
