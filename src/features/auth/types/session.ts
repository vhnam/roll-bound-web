export type User = { id: string; name: string; email: string }

/** `expiresAt` is a UTC ISO 8601 string. */
export type Session = { user: User; expiresAt: string }
