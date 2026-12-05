import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '#/shared/api/client'

import { meQueryOptions } from './me.queries'
import { sessionQueryOptions } from './session.queries'

const user = { id: 'user-a', name: 'Example User', email: 'person@example.test' }
const otherUser = { id: 'user-b', name: 'Another User', email: 'other@example.test' }
const session = { user, expiresAt: '2027-02-03T04:05:06.000Z' }
const client = new QueryClient({
  defaultOptions: { queries: { retry: 2, retryDelay: 0, staleTime: Infinity } },
})

afterEach(() => {
  client.clear()
  vi.restoreAllMocks()
})

describe('meQueryOptions', () => {
  it('caches a matching public user under that identity', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: user })
    const query = meQueryOptions(user.id)

    await expect(client.fetchQuery(query)).resolves.toEqual(user)
    expect(client.getQueryData(query.queryKey)).toEqual(user)
    expect(client.getQueryData(meQueryOptions(otherUser.id).queryKey)).toBeUndefined()
    expect(get).toHaveBeenCalledExactlyOnceWith('/api/me', { signal: expect.any(AbortSignal) })
  })

  it('rejects a different user, invalidates the session, and never caches or retries the mismatch', async () => {
    const readSession = sessionQueryOptions()
    client.setQueryData(readSession.queryKey, session)
    const sessionQuery = client
      .getQueryCache()
      .find({ queryKey: readSession.queryKey, exact: true })
    const invalidated = vi.fn()
    const unsubscribe = client.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'invalidate' &&
        event.query === sessionQuery
      )
        invalidated()
    })
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: otherUser })
    const query = meQueryOptions(user.id)

    try {
      await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(Error)
      expect(client.getQueryState(query.queryKey)).toMatchObject({
        status: 'error',
        data: undefined,
      })
      expect(client.getQueryData(meQueryOptions(otherUser.id).queryKey)).toBeUndefined()
      expect(invalidated).toHaveBeenCalledTimes(1)
      expect(get.mock.calls.filter(([url]) => url === '/api/me')).toHaveLength(1)
    } finally {
      unsubscribe()
    }
  })

  it('rechecks the inactive session after a successful response with a different ID', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url) => ({
      data: url === '/api/me' ? otherUser : session,
    }))
    await client.fetchQuery(sessionQueryOptions())

    await expect(client.fetchQuery(meQueryOptions(user.id))).rejects.toBeInstanceOf(Error)
    expect(get.mock.calls.filter(([url]) => url === '/api/auth/session')).toHaveLength(2)
  })

  it('does not cache malformed identity data with the matching ID', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { id: user.id, name: { unexpected: 'object' }, email: user.email },
    })
    const query = meQueryOptions(user.id)

    const result = await client.fetchQuery(query).catch((error: unknown) => error)
    expect.soft(result).toBeInstanceOf(Error)
    expect(client.getQueryData(query.queryKey)).toBeUndefined()
    expect(get.mock.calls.filter(([url]) => url === '/api/me')).toHaveLength(1)
  })
})
