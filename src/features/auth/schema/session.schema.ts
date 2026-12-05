import * as v from 'valibot'

import type { Session, User } from '../types/session'

// The annotations make the compiler check that the schemas and `types/session.ts` agree.
export const userSchema: v.GenericSchema<User> = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  name: v.string(),
  email: v.string(),
})

// `isoTimestamp` accepts the output of `Date.prototype.toISOString()`.
export const sessionSchema: v.GenericSchema<Session> = v.object({
  user: userSchema,
  expiresAt: v.pipe(v.string(), v.isoTimestamp()),
})
