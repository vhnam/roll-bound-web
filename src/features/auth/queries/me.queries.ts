import { queryOptions } from '@tanstack/react-query'

import { getMe } from '../api/auth.api'
import { sessionQueryOptions } from './session.queries'

export const meQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ['auth', 'me', userId],
    queryFn: async ({ client, signal }) => {
      const me = await getMe(signal)
      if (me.id !== userId) {
        // Never cache another user's data under this key. Read the session from the server now, also when no
        // component observes it. A failed recheck does not replace the mismatch error.
        await client.invalidateQueries({
          queryKey: sessionQueryOptions().queryKey,
          exact: true,
          refetchType: 'all',
        })
        throw new Error('The account does not match the session.')
      }
      return me
    },
    // The page has a retry action.
    retry: false,
    networkMode: 'always',
  })
