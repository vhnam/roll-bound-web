export type PublicUser = { id: string; name: string; email: string }

/** `expiresAt` is a UTC ISO 8601 string. */
export type PublicSession = { user: PublicUser; expiresAt: string }
