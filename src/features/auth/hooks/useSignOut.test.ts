import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders, type AxiosAdapter } from 'axios'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '#/shared/api/client'

import { setupSessionEvents } from '../queries/session.events'
import { sessionQueryOptions } from '../queries/session.queries'
import { createAuthUiStore } from '../store/auth-ui.store'
import type { Session } from '../types/session'
import { useSignOut } from './useSignOut'

const session: Session = {
  user: { id: 'user-a', name: 'Example User', email: 'person@example.test' },
  expiresAt: '2027-02-03T04:05:06.000Z',
}
const { queryKey } = sessionQueryOptions()
const privateKey = ['auth', 'me', session.user.id]
const postMessage = vi.fn()
const originalAdapter = apiClient.defaults.adapter
let client: QueryClient

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 2 } },
  })
  postMessage.mockClear()
  vi.stubGlobal(
    'BroadcastChannel',
    class {
      postMessage = postMessage
    },
  )
})

afterEach(() => {
  client.clear()
  apiClient.defaults.adapter = originalAdapter
  vi.unstubAllGlobals()
})

function setup() {
  const store = createAuthUiStore()
  const router = { invalidate: vi.fn().mockResolvedValue(undefined) }
  setupSessionEvents({ queryClient: client, router, authUiStore: store })
  client.setQueryData(queryKey, session)
  client.setQueryData(privateKey, session.user)
  postMessage.mockClear()
  const onSignedOut = vi.fn()
  const { submit } = renderSignOut({ store, onSignedOut })
  return { submit, store, onSignedOut, router }
}

function renderSignOut(options: Parameters<typeof useSignOut>[0], queryClient = client) {
  let control: ReturnType<typeof useSignOut> | undefined

  function Harness() {
    control = useSignOut(options)
    return null
  }
  renderToString(
    createElement(QueryClientProvider, { client: queryClient }, createElement(Harness)),
  )
  if (!control) throw new Error('The sign-out hook did not render.')
  return control
}

function deferred<Value>() {
  let resolve!: (value: Value) => void
  const promise = new Promise<Value>((complete) => {
    resolve = complete
  })
  return { promise, resolve }
}

function installResponse(status: number | Promise<number>, data?: unknown) {
  // Apply Axios's status predicate just as the HTTP adapters apply it on response.
  const adapter = vi.fn<AxiosAdapter>(async (config) => {
    const resolved = await status
    const response = { status: resolved, statusText: '', headers: new AxiosHeaders(), config, data }
    if (!config.validateStatus?.(resolved)) {
      throw new AxiosError('Rejected status', 'ERR_BAD_RESPONSE', config, undefined, response)
    }
    return response
  })
  apiClient.defaults.adapter = adapter
  return adapter
}

function expectUnconfirmed(result: ReturnType<typeof setup>) {
  expect(result.store.getState().signOutUnconfirmed).toBe(true)
  expect(client.getQueryData(queryKey)).toEqual(session)
  expect(client.getQueryData(privateKey)).toBeUndefined()
  expect(postMessage).not.toHaveBeenCalled()
  expect(result.onSignedOut).not.toHaveBeenCalled()
  expect(result.router.invalidate).not.toHaveBeenCalled()
}

describe('useSignOut', () => {
  it('confirms only a 204, removes private data, and broadcasts once before navigating', async () => {
    const result = setup()
    const adapter = installResponse(204)
    result.store.getState().setSignOutUnconfirmed(true)
    result.onSignedOut.mockImplementation(() => {
      expect(client.getQueryData(queryKey)).toBeNull()
      expect(postMessage).toHaveBeenCalledExactlyOnceWith('session-changed')
    })
    await result.submit()

    expect(adapter).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        method: 'post',
        url: '/api/auth/sign-out',
      }),
    )
    expect(result.store.getState().signOutUnconfirmed).toBe(false)
    expect(client.getQueryData(privateKey)).toBeUndefined()
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
  })

  it.each([
    [200, '<!doctype html>'],
    [200, { success: true }],
    [201, undefined],
    [202, undefined],
    [205, undefined],
    [302, undefined],
    [401, undefined],
    [503, undefined],
  ])('keeps sign-out unconfirmed on status %d', async (status, data) => {
    const result = setup()
    const adapter = installResponse(status, data)
    await result.submit()

    expect(adapter).toHaveBeenCalledTimes(1)
    expectUnconfirmed(result)
  })

  it.each(['ERR_NETWORK', 'ECONNABORTED', 'ERR_CANCELED'])(
    'keeps sign-out unconfirmed on %s',
    async (code) => {
      const result = setup()
      const adapter = vi
        .fn<AxiosAdapter>()
        .mockRejectedValue(new AxiosError('Request failed', code))
      apiClient.defaults.adapter = adapter
      await result.submit()

      expect(adapter).toHaveBeenCalledTimes(1)
      expectUnconfirmed(result)
    },
  )

  it('suppresses concurrent sign-out submissions', async () => {
    const result = setup()
    const held = deferred<number>()
    const adapter = installResponse(held.promise)
    const first = result.submit()
    await result.submit()
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
    await result.submit()
    expect(result.onSignedOut).not.toHaveBeenCalled()
    held.resolve(204)
    await first

    expect(adapter).toHaveBeenCalledTimes(1)
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
    expect(postMessage).toHaveBeenCalledTimes(1)
  })

  it('does not restore the session when a cancelled read completes after confirmation', async () => {
    const result = setup()
    const held = deferred<Session>()
    const read = vi.fn(({ signal }: { signal: AbortSignal }) => {
      expect(signal.aborted).toBe(false)
      return held.promise
    })
    const old = client
      .fetchQuery({ queryKey, staleTime: 0, queryFn: read })
      .catch((error: unknown) => error)
    expect(read).toHaveBeenCalledTimes(1)
    installResponse(204)
    await result.submit()
    held.resolve(session)
    await old

    expect(read.mock.calls[0][0].signal.aborted).toBe(true)
    expect(client.getQueryData(queryKey)).toBeNull()
    expect(postMessage).toHaveBeenCalledExactlyOnceWith('session-changed')
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
  })

  it.each(['first', 'second'])(
    'shares one request between two controls when the %s one starts',
    async (starter) => {
      const result = setup()
      const otherSignedOut = vi.fn()
      const other = renderSignOut({ store: result.store, onSignedOut: otherSignedOut })
      const held = deferred<number>()
      const adapter = installResponse(held.promise)
      const [start, press] =
        starter === 'first' ? [result.submit, other.submit] : [other.submit, result.submit]
      const [started, ignored] =
        starter === 'first'
          ? [result.onSignedOut, otherSignedOut]
          : [otherSignedOut, result.onSignedOut]

      const running = start()
      const samePress = press()
      await vi.waitFor(() => expect(adapter).toHaveBeenCalled())
      const latePress = press()
      const options = { store: result.store, onSignedOut: vi.fn() }
      expect(renderSignOut(options).pending).toBe(true)
      held.resolve(204)
      await Promise.all([running, samePress, latePress])

      expect(adapter).toHaveBeenCalledTimes(1)
      expect(started).toHaveBeenCalledTimes(1)
      expect(ignored).not.toHaveBeenCalled()
      expect(postMessage).toHaveBeenCalledTimes(1)
      expect(renderSignOut(options).pending).toBe(false)
    },
  )

  it('ignores a press from another control during the cleanup after a 204', async () => {
    const result = setup()
    const other = renderSignOut(result)
    const adapter = installResponse(204)
    const cancelQueries = client.cancelQueries.bind(client)
    let press: Promise<void> | undefined
    vi.spyOn(client, 'cancelQueries').mockImplementation((filters, options) => {
      // The session read is cancelled only after the 204.
      if (filters?.queryKey === queryKey) press ??= other.submit()
      return cancelQueries(filters, options)
    })
    await result.submit()
    expect(press).toBeDefined()
    await press

    expect(adapter).toHaveBeenCalledTimes(1)
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
  })

  it('keeps pending sign-out state separate for each QueryClient', async () => {
    const result = setup()
    const otherClient = new QueryClient()
    const otherOptions = { store: createAuthUiStore(), onSignedOut: vi.fn() }
    const held = deferred<number>()
    const adapter = installResponse(held.promise)
    const running = result.submit()
    try {
      await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1))
      expect(renderSignOut(result).pending).toBe(true)

      const other = renderSignOut(otherOptions, otherClient)
      expect(other.pending).toBe(false)
      const otherAdapter = installResponse(204)
      await other.submit()

      expect(otherAdapter).toHaveBeenCalledTimes(1)
      expect(otherOptions.onSignedOut).toHaveBeenCalledTimes(1)
      expect(result.onSignedOut).not.toHaveBeenCalled()
    } finally {
      held.resolve(204)
      await running
      otherClient.clear()
    }
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
  })

  it('lets another control retry after a failure', async () => {
    const result = setup()
    const other = renderSignOut(result)
    const failed = installResponse(503)
    await result.submit()
    expect(failed).toHaveBeenCalledTimes(1)
    expectUnconfirmed(result)

    const retried = installResponse(204)
    await other.submit()

    expect(retried).toHaveBeenCalledTimes(1)
    expect(result.store.getState().signOutUnconfirmed).toBe(false)
    expect(client.getQueryData(queryKey)).toBeNull()
    expect(result.onSignedOut).toHaveBeenCalledTimes(1)
    expect(postMessage).toHaveBeenCalledTimes(1)
  })
})
