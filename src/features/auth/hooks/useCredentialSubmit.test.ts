import {
  QueryClient,
  QueryClientProvider,
  isCancelledError,
  onlineManager,
} from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sessionQueryOptions } from '../queries/session.queries'
import type { Session } from '../types/session'
import { useCredentialSubmit } from './useCredentialSubmit'

const router = vi.hoisted(() => ({ invalidate: vi.fn<() => Promise<void>>() }))
vi.mock('@tanstack/react-router', () => ({ useRouter: () => router }))

const credentials = {
  email: 'person@example.test',
  password: ['credential', 'cache', 'fixture'].join('-'),
}
const session: Session = {
  user: { id: 'fixture-id', name: 'Test User', email: credentials.email },
  expiresAt: '2027-01-01T00:00:00.000Z',
}
const { queryKey } = sessionQueryOptions()
let client: QueryClient

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: 3 } },
  })
  client.mount()
  router.invalidate.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  client.clear()
  client.unmount()
  onlineManager.setOnline(true)
  vi.restoreAllMocks()
})

function setup(request = vi.fn<(input: typeof credentials) => Promise<Session>>()) {
  const onSuccess = vi.fn()
  const onFailure = vi.fn()
  let submit: ((input: typeof credentials) => Promise<void>) | undefined

  // Render once to give the hook real React refs and a real TanStack MutationObserver.
  function Harness() {
    submit = useCredentialSubmit(request, { onSuccess, onFailure })
    return null
  }
  renderToString(createElement(QueryClientProvider, { client }, createElement(Harness)))
  if (!submit) throw new Error('The credential hook did not render.')
  return { submit, request, onSuccess, onFailure }
}

function deferred<Value>() {
  let resolve!: (value: Value) => void
  const promise = new Promise<Value>((complete) => {
    resolve = complete
  })
  return { promise, resolve }
}

function axiosFailure(code: string | undefined) {
  const config = { headers: new AxiosHeaders(), data: JSON.stringify(credentials) }
  return new AxiosError(
    'upstream error',
    undefined,
    config,
    undefined,
    code === undefined
      ? undefined
      : {
          status: 400,
          statusText: 'Bad Request',
          headers: {},
          config,
          data: { code },
        },
  )
}

describe('useCredentialSubmit', () => {
  it('sends a single request for concurrent calls and reports success once', async () => {
    const pending = deferred<Session>()
    const { submit, request, onSuccess, onFailure } = setup()
    request.mockReturnValueOnce(pending.promise)

    const first = submit(credentials)
    await submit(credentials)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    await submit(credentials)
    expect(request).toHaveBeenCalledTimes(1)
    expect(onSuccess).not.toHaveBeenCalled()
    expect(onFailure).not.toHaveBeenCalled()

    pending.resolve(session)
    await first
    expect(client.getQueryData(queryKey)).toEqual(session)
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(onFailure).not.toHaveBeenCalled()
  })

  it('does not retry a failure or replay a submission when the client comes back online', async () => {
    onlineManager.setOnline(false)
    const { submit, request, onSuccess, onFailure } = setup()
    request.mockRejectedValue(axiosFailure(undefined))

    const submission = submit(credentials)
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    await submission
    expect(onFailure).toHaveBeenCalledExactlyOnceWith('TRANSPORT')
    expect(onSuccess).not.toHaveBeenCalled()

    onlineManager.setOnline(true)
    await client.resumePausedMutations()
    expect(request).toHaveBeenCalledTimes(1)
    expect(
      client
        .getMutationCache()
        .getAll()
        .some((mutation) => mutation.state.isPaused),
    ).toBe(false)
  })

  it('keeps the new session when a cancelled older read later returns null', async () => {
    const previous = deferred<null>()
    const launched = vi.fn(() => previous.promise)
    const stale = client
      .fetchQuery({ queryKey, queryFn: launched })
      .catch((error: unknown) => error)
    expect(launched).toHaveBeenCalledTimes(1)
    const { submit, request, onSuccess } = setup()
    request.mockResolvedValueOnce(session)

    await submit(credentials)
    previous.resolve(null)
    await previous.promise
    expect(isCancelledError(await stale)).toBe(true)
    expect(client.getQueryData(queryKey)).toEqual(session)
    expect(onSuccess).toHaveBeenCalledTimes(1)
  })

  it('keeps the password out of the mutation cache while the request runs', async () => {
    const pending = deferred<Session>()
    const { submit, request } = setup()
    request.mockReturnValueOnce(pending.promise)

    const submission = submit(credentials)
    await vi.waitFor(() => expect(request).toHaveBeenCalledExactlyOnceWith(credentials))
    const states = client
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state)
    expect(states).toHaveLength(1)
    expect(JSON.stringify(states).includes(credentials.password)).toBe(false)

    pending.resolve(session)
    await submission
  })

  it.each(['success', 'failure'] as const)(
    'leaves no password in the mutation cache after a completed %s',
    async (outcome) => {
      const { submit, request } = setup()
      if (outcome === 'success') request.mockResolvedValueOnce(session)
      else request.mockRejectedValueOnce(axiosFailure('INVALID_CREDENTIALS'))

      await submit(credentials)

      const states = client
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state)
      expect(JSON.stringify(states).includes(credentials.password)).toBe(false)
    },
  )

  it.each([
    ['INVALID_INPUT', 'INVALID_INPUT'],
    ['INVALID_CREDENTIALS', 'INVALID_CREDENTIALS'],
    ['EMAIL_TAKEN', 'EMAIL_TAKEN'],
    ['ORIGIN_DENIED', 'ORIGIN_DENIED'],
    ['RATE_LIMITED', 'RATE_LIMITED'],
    ['AUTH_UNAVAILABLE', 'AUTH_UNAVAILABLE'],
    ['UNKNOWN_CODE', 'TRANSPORT'],
    ['constructor', 'TRANSPORT'],
    [undefined, 'TRANSPORT'],
  ])('maps API error %s to %s without exposing the Axios error', async (code, expected) => {
    const { submit, request, onSuccess, onFailure } = setup()
    request.mockRejectedValueOnce(axiosFailure(code))

    await submit(credentials)

    expect(onFailure).toHaveBeenCalledExactlyOnceWith(expected)
    expect(onSuccess).not.toHaveBeenCalled()
    expect(client.getQueryData(queryKey)).toBeUndefined()
  })

  it.each(['invalidate', 'cancelQueries'] as const)(
    'still reports success when %s rejects after the request succeeds',
    async (operation) => {
      if (operation === 'invalidate')
        router.invalidate.mockRejectedValueOnce(new Error('router error'))
      else vi.spyOn(client, 'cancelQueries').mockRejectedValueOnce(new Error('cancellation error'))
      const { submit, request, onSuccess, onFailure } = setup()
      request.mockResolvedValueOnce(session)

      await submit(credentials)

      expect(client.getQueryData(queryKey)).toEqual(session)
      expect(router.invalidate).toHaveBeenCalledTimes(1)
      expect(onSuccess).toHaveBeenCalledTimes(1)
      expect(onFailure).not.toHaveBeenCalled()
    },
  )
})
