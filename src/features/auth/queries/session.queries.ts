import { queryOptions, useQuery } from '@tanstack/react-query'

import { getSession } from '../api/auth.api'

const sessionKey = ['auth', 'session'] as const

export const sessionQueryOptions = () =>
  queryOptions({
    queryKey: sessionKey,
    queryFn: ({ signal }) => getSession(signal),
    refetchOnWindowFocus: 'always',
    // An offline read fails at once and does not stay paused.
    networkMode: 'always',
  })

// Rechecks the session on window focus. A failed background read keeps the data: an outage does not sign out.
// The route guard has just read the session, so mounting does not read it again.
export const useSessionQuery = () => useQuery({ ...sessionQueryOptions(), refetchOnMount: false })
