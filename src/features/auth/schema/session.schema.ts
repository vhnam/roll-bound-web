import * as v from 'valibot'

import type { PublicSession, PublicUser } from '../types/session'

// The annotations make the compiler check that the schemas and `types/session.ts` agree.
export const publicUserSchema: v.GenericSchema<PublicUser> = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  name: v.string(),
  email: v.string(),
})

// `isoTimestamp` accepts the output of `Date.prototype.toISOString()`.
export const publicSessionSchema: v.GenericSchema<PublicSession> = v.object({
  user: publicUserSchema,
  expiresAt: v.pipe(v.string(), v.isoTimestamp()),
})
