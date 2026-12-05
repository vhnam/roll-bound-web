import { hashKey, type Query, type QueryClient } from '@tanstack/react-query'
import type { AnyRouter } from '@tanstack/react-router'
import { isAxiosError } from 'axios'

import type { AuthUiStore } from '../store/auth-ui.store'
import type { Session } from '../types/session'
import { isPrivateQueryOf, privateQueriesOf } from './private-queries'
import { sessionQueryOptions } from './session.queries'

const CHANNEL_NAME = 'rollbound:session'
// No identity data: the receiver reads the session from the server.
const SESSION_CHANGED = 'session-changed'

type SessionEventsDeps = {
  router: Pick<AnyRouter, 'invalidate'>
  queryClient: QueryClient
  authUiStore: AuthUiStore
}

/**
 * Browser only. Keeps the private data and the router in step with the session query: a changed
 * identity, a sign-out or sign-in in another tab, and a 401 from a private query.
 * Nothing here logs an error, a session or a message.
 */
export function setupSessionEvents({ router, queryClient, authUiStore }: SessionEventsDeps) {
  const cache = queryClient.getQueryCache()
  const { queryKey } = sessionQueryOptions()
  const sessionHash = hashKey(queryKey)
  const sessionFilter = { queryKey, exact: true } as const
  const channel = new BroadcastChannel(CHANNEL_NAME)
  const invalidateRouter = () => router.invalidate().catch(() => {})

  let known: { userId: string; expiresAt: string } | null = null
  let latestMessage = 0
  let unauthorizedRead: Promise<unknown> | undefined

  function onSessionSuccess(session: Session | null) {
    const next = session && { userId: session.user.id, expiresAt: session.expiresAt }
    // Renewal is off, so `expiresAt` is constant for one session.
    const changed = next?.userId !== known?.userId || next?.expiresAt !== known?.expiresAt
    // A null read confirms the revocation.
    if (!next || changed) authUiStore.getState().setSignOutUnconfirmed(false)
    const previousUserId = known?.userId
    known = next
    if (previousUserId && previousUserId !== next?.userId) {
      const filters = privateQueriesOf(previousUserId)
      void queryClient.cancelQueries(filters)
      queryClient.removeQueries(filters)
      void invalidateRouter()
    }
  }

  // A 401 of a private query of the current user: read the session once, never replay the request.
  function onPrivateError(query: Query, error: unknown) {
    if (!known || !isPrivateQueryOf(query, known.userId)) return
    if (!isAxiosError(error) || error.response?.status !== 401) return
    unauthorizedRead ??= queryClient
      .fetchQuery({ ...sessionQueryOptions(), staleTime: 0 })
      .catch(() => {})
      .finally(() => {
        unauthorizedRead = undefined
      })
  }

  cache.subscribe((event) => {
    if (event.type !== 'updated') return
    const { query, action } = event
    if (query.queryHash !== sessionHash) {
      if (action.type === 'error') onPrivateError(query, action.error)
      return
    }
    if (action.type !== 'success') return
    onSessionSuccess(query.state.data as Session | null)
    // Only sign-in, sign-up and sign-out write the session by hand. A read never sends a message.
    if (action.manual) channel.postMessage(SESSION_CHANGED)
  })

  async function readAgain() {
    const message = ++latestMessage
    if (!cache.find(sessionFilter)) return
    try {
      await queryClient.cancelQueries(sessionFilter)
      // A newer message starts its own read after this point.
      if (message !== latestMessage) return
      await queryClient.invalidateQueries({ ...sessionFilter, refetchType: 'none' })
      await queryClient.fetchQuery({ ...sessionQueryOptions(), staleTime: 0 })
    } catch {
      // The router is invalidated below: the guard shows the error instead of old private content.
    }
    // The cancel can reject a read that the guard waits for, so the guard runs again after the latest
    // read, with success or failure. After a success it uses the fresh value and sends no request.
    if (message === latestMessage) await invalidateRouter()
  }

  channel.onmessage = () => {
    void readAgain()
  }
}
