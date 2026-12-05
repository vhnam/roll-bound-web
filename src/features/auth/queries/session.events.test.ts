import { QueryClient, isCancelledError } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '#/shared/api/client'

import { createAuthUiStore } from '../store/auth-ui.store'
import type { Session } from '../types/session'
import { setupSessionEvents } from './session.events'
import { sessionQueryOptions } from './session.queries'

const sessionA: Session = {
  user: { id: 'user-a', name: 'First User', email: 'first@example.test' },
  expiresAt: '2027-02-03T04:05:06.000Z',
}
const sessionB: Session = {
  user: { id: 'user-b', name: 'Second User', email: 'second@example.test' },
  expiresAt: '2027-02-04T04:05:06.000Z',
}
const sessionOptions = sessionQueryOptions()
const firstKey = ['auth', 'me', sessionA.user.id]
const secondKey = ['auth', 'me', sessionB.user.id]

class TestChannel {
  static channels: TestChannel[] = []
  onmessage?: (message: MessageEvent) => void
  postMessage = vi.fn((data: unknown) => {
    for (const peer of TestChannel.channels) {
      if (peer !== this && peer.name === this.name) peer.receive(data)
    }
  })

  constructor(readonly name: string) {
    TestChannel.channels.push(this)
  }

  receive(data: unknown = 'session-changed') {
    this.onmessage?.(new MessageEvent('message', { data }))
  }
}

const clients: QueryClient[] = []

beforeEach(() => {
  TestChannel.channels = []
  vi.stubGlobal('BroadcastChannel', TestChannel)
})

afterEach(() => {
  for (const client of clients.splice(0)) client.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  clients.push(queryClient)
  const router = { invalidate: vi.fn().mockResolvedValue(undefined) }
  const authUiStore = createAuthUiStore()
  setupSessionEvents({ queryClient, router, authUiStore })
  const channel = TestChannel.channels.at(-1)
  if (!channel) throw new Error('No channel was opened.')
  return { queryClient, router, authUiStore, channel }
}

function deferred<Value>() {
  let resolve!: (value: Value) => void
  const promise = new Promise<Value>((complete) => {
    resolve = complete
  })
  return { promise, resolve }
}

function unauthorized() {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Unauthorized', undefined, config, undefined, {
    status: 401,
    statusText: 'Unauthorized',
    headers: {},
    config,
    data: { code: 'UNAUTHENTICATED' },
  })
}

describe('session events', () => {
  it('removes the old identity data and cancels an old read when the session changes', async () => {
    const { queryClient, router, channel, authUiStore } = setup()
    const get = vi.spyOn(apiClient, 'get')
    get.mockResolvedValueOnce({ data: sessionA }).mockResolvedValueOnce({ data: sessionB })
    await queryClient.fetchQuery(sessionOptions)
    queryClient.setQueryData(firstKey, sessionA.user)
    queryClient.setQueryData(secondKey, sessionB.user)
    queryClient.setQueryData(['public', 'settings'], 'cached')
    authUiStore.getState().setSignOutUnconfirmed(true)

    const held = deferred<typeof sessionA.user>()
    const lateKey = ['auth', 'private', sessionA.user.id]
    const oldRead = queryClient
      .fetchQuery({ queryKey: lateKey, queryFn: () => held.promise })
      .catch((error: unknown) => error)

    await queryClient.fetchQuery({ ...sessionOptions, staleTime: 0 })
    held.resolve(sessionA.user)
    expect(isCancelledError(await oldRead)).toBe(true)
    expect(queryClient.getQueryState(firstKey)).toBeUndefined()
    expect(queryClient.getQueryState(lateKey)).toBeUndefined()
    expect(queryClient.getQueryData(secondKey)).toEqual(sessionB.user)
    expect(queryClient.getQueryData(['public', 'settings'])).toBe('cached')
    expect(queryClient.getQueryData(sessionOptions.queryKey)).toEqual(sessionB)
    expect(authUiStore.getState().signOutUnconfirmed).toBe(false)
    expect(router.invalidate).toHaveBeenCalledTimes(1)
    expect(channel.postMessage).not.toHaveBeenCalled()
  })

  it('broadcasts only manual session writes without identity data or a read-and-broadcast loop', async () => {
    const sender = setup()
    const receiver = setup()
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: sessionA })
    await sender.queryClient.fetchQuery(sessionOptions)
    await receiver.queryClient.fetchQuery(sessionOptions)
    sender.queryClient.setQueryData(['public', 'settings'], 'cached')
    expect(sender.channel.postMessage).not.toHaveBeenCalled()
    expect(receiver.channel.postMessage).not.toHaveBeenCalled()

    get.mockResolvedValue({ data: sessionB })
    sender.queryClient.setQueryData(sessionOptions.queryKey, sessionB)
    await vi.waitFor(() => {
      expect(receiver.queryClient.getQueryData(sessionOptions.queryKey)).toEqual(sessionB)
    })
    expect(sender.channel.postMessage).toHaveBeenCalledExactlyOnceWith('session-changed')
    expect(receiver.channel.postMessage).not.toHaveBeenCalled()
    expect(get).toHaveBeenCalledTimes(3)

    get.mockResolvedValue({ data: null })
    sender.queryClient.setQueryData(sessionOptions.queryKey, null)
    await vi.waitFor(() => {
      expect(receiver.queryClient.getQueryData(sessionOptions.queryKey)).toBeNull()
    })
    expect(sender.channel.postMessage.mock.calls).toEqual([
      ['session-changed'],
      ['session-changed'],
    ])
    expect(receiver.channel.postMessage).not.toHaveBeenCalled()
    expect(get).toHaveBeenCalledTimes(4)
  })

  it.each([1, 2])(
    'keeps the latest session after %d messages interrupt the first read',
    async (count) => {
      const { queryClient, router, channel } = setup()
      const original = deferred<{ data: Session }>()
      const intermediate = deferred<{ data: Session }>()
      const latest = deferred<{ data: Session }>()
      const get = vi.spyOn(apiClient, 'get').mockReturnValueOnce(original.promise)
      if (count === 2) get.mockReturnValueOnce(intermediate.promise)
      get.mockReturnValueOnce(latest.promise)

      const firstRead = queryClient.fetchQuery(sessionOptions).catch((error: unknown) => error)
      expect(get).toHaveBeenCalledTimes(1)
      channel.receive()
      await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(2))
      if (count === 2) {
        channel.receive()
        await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(3))
      }

      latest.resolve({ data: sessionB })
      await vi.waitFor(() => expect(router.invalidate).toHaveBeenCalledTimes(1))
      original.resolve({ data: sessionA })
      intermediate.resolve({ data: sessionA })
      await Promise.all([original.promise, intermediate.promise])
      expect(isCancelledError(await firstRead)).toBe(true)
      expect(queryClient.getQueryData(sessionOptions.queryKey)).toEqual(sessionB)
      expect(channel.postMessage).not.toHaveBeenCalled()
      expect(get).toHaveBeenCalledTimes(count + 1)
    },
  )

  it('makes one session read for simultaneous 401s and never replays the private reads', async () => {
    const { queryClient, channel } = setup()
    queryClient.setQueryData(sessionOptions.queryKey, sessionA)
    channel.postMessage.mockClear()
    const held = deferred<{ data: Session }>()
    const get = vi.spyOn(apiClient, 'get').mockReturnValueOnce(held.promise)
    const first = vi.fn().mockRejectedValue(unauthorized())
    const second = vi.fn().mockRejectedValue(unauthorized())

    await Promise.all([
      expect(queryClient.fetchQuery({ queryKey: firstKey, queryFn: first })).rejects.toBeInstanceOf(
        AxiosError,
      ),
      expect(
        queryClient.fetchQuery({
          queryKey: ['auth', 'private', sessionA.user.id],
          queryFn: second,
        }),
      ).rejects.toBeInstanceOf(AxiosError),
    ])
    expect(get).toHaveBeenCalledExactlyOnceWith('/api/auth/session', {
      signal: expect.any(AbortSignal),
    })
    held.resolve({ data: sessionA })
    await vi.waitFor(() =>
      expect(queryClient.getQueryState(sessionOptions.queryKey)?.fetchStatus).toBe('idle'),
    )
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    expect(channel.postMessage).not.toHaveBeenCalled()
  })

  it('ignores a 401 with an old user key after a different user is signed in', async () => {
    const { queryClient, router, channel } = setup()
    queryClient.setQueryData(sessionOptions.queryKey, sessionA)
    queryClient.setQueryData(sessionOptions.queryKey, sessionB)
    channel.postMessage.mockClear()
    router.invalidate.mockClear()
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: null })

    await expect(
      queryClient.fetchQuery({
        queryKey: firstKey,
        queryFn: () => Promise.reject(unauthorized()),
      }),
    ).rejects.toBeInstanceOf(AxiosError)
    expect(queryClient.getQueryData(sessionOptions.queryKey)).toEqual(sessionB)
    expect(get).not.toHaveBeenCalled()
    expect(router.invalidate).not.toHaveBeenCalled()
    expect(channel.postMessage).not.toHaveBeenCalled()
  })
})
