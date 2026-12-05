import type { Query, QueryFilters } from '@tanstack/react-query'

/** Rule: a private query has the user ID as an element of its query key. */
export const isPrivateQueryOf = (query: Query, userId: string) => query.queryKey.includes(userId)

export const privateQueriesOf = (userId: string): QueryFilters => ({
  predicate: (query) => isPrivateQueryOf(query, userId),
})
