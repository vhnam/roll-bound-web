import { queryOptions } from '@tanstack/react-query'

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
