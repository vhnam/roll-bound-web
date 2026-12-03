import { QueryClient } from '@tanstack/react-query'
import { createMemoryHistory, isRedirect } from '@tanstack/react-router'
import { AxiosError } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAuthUiStore, sessionQueryOptions } from '#/features/auth'
import { apiClient } from '#/shared/api/client'

import { Route } from '../routes/_authed'

const returnPath = '/account?tab=security&from=one%20two#devices'
const history = createMemoryHistory({ initialEntries: [returnPath] })
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
const user = { id: 'user-a', name: 'Example User', email: 'person@example.test' }
const session = { user, expiresAt: '2027-02-03T04:05:06.000Z' }

afterEach(() => {
  client.clear()
  vi.restoreAllMocks()
})

async function checkSession() {
  const beforeLoad = Route.options.beforeLoad
  if (!beforeLoad) throw new Error('Expected the private route to have a guard.')
  const { href, pathname, hash, search, state } = history.location
  return beforeLoad({
    context: { queryClient: client, authUiStore: createAuthUiStore() },
    location: {
      href,
      publicHref: href,
      pathname,
      hash: hash.slice(1),
      search: { tab: 'security', from: 'one two' },
      searchStr: search,
      state,
      external: false,
    },
    search: { tab: 'security', from: 'one two' },
    cause: 'enter',
    preload: false,
    params: {},
    matches: [],
    routeId: '/_authed',
    abortController: new AbortController(),
    navigate: vi.fn(),
    buildLocation: vi.fn(),
  })
}

describe('private route guard', () => {
  it('redirects after a successful null read and preserves the full return path', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: null })
    const result = await checkSession().catch((error: unknown) => error)
    expect(isRedirect(result)).toBe(true)
    if (!isRedirect(result)) throw new Error('Expected an anonymous session redirect.')
    expect(result.options).toMatchObject({
      to: '/auth/sign-in',
      search: { redirect: returnPath },
      replace: true,
    })
    expect(get).toHaveBeenCalledExactlyOnceWith('/api/auth/session', {
      signal: expect.any(AbortSignal),
    })
  })

  it('propagates a transport failure without redirecting', async () => {
    const error = new AxiosError('Network error', 'ERR_NETWORK')
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce(error)
    await expect(checkSession()).rejects.toBe(error)
    expect(isRedirect(error)).toBe(false)
  })

  it.each([
    ['HTML', '<!doctype html><title>Upstream page</title>'],
    ['undefined', undefined],
    ['false', false],
    ['a missing user ID', { user: { name: 'Example' }, expiresAt: session.expiresAt }],
    ['an invalid expiry string', { user, expiresAt: 'not a timestamp' }],
    ['an incomplete user', { user: { id: user.id }, expiresAt: session.expiresAt }],
  ])('treats %s as invalid session data without redirecting', async (_case, data) => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data })
    const result = await checkSession().catch((error: unknown) => error)
    expect(isRedirect(result)).toBe(false)
    expect(result).toBeInstanceOf(Error)
  })

  it('puts only the user ID in the route context', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: session })
    await expect(checkSession()).resolves.toEqual({ userId: user.id })
  })

  it('reuses a completed session read before five seconds and rechecks at expiry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      const started = Date.now()
      const get = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({ data: session })
        .mockResolvedValueOnce({ data: null })

      await expect(checkSession()).resolves.toEqual({ userId: user.id })
      vi.setSystemTime(started + 4_999)
      await expect(checkSession()).resolves.toEqual({ userId: user.id })
      expect(get).toHaveBeenCalledTimes(1)

      vi.setSystemTime(started + 5_000)
      expect(isRedirect(await checkSession().catch((error: unknown) => error))).toBe(true)
      expect(get).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('rechecks an invalidated session within the five-second window', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({ data: session })
      .mockResolvedValueOnce({ data: null })
    await expect(checkSession()).resolves.toEqual({ userId: user.id })
    await client.invalidateQueries({
      queryKey: sessionQueryOptions().queryKey,
      refetchType: 'none',
    })

    expect(isRedirect(await checkSession().catch((error: unknown) => error))).toBe(true)
    expect(get).toHaveBeenCalledTimes(2)
  })
})
