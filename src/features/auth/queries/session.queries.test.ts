import { QueryClient } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from '#/shared/api/client'

import { sessionQueryOptions } from './session.queries'

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

afterEach(() => {
  client.clear()
  vi.restoreAllMocks()
})

describe('session query', () => {
  it('stores a successful null response as anonymous session data', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: null })
    const query = sessionQueryOptions()

    await expect(client.fetchQuery(query)).resolves.toBeNull()
    expect(client.getQueryState(query.queryKey)).toMatchObject({ status: 'success', data: null })
    expect(get).toHaveBeenCalledWith('/api/auth/session', { signal: expect.any(AbortSignal) })
  })

  it('keeps a transport failure as an error', async () => {
    const failure = new AxiosError('Network Error', 'ERR_NETWORK')
    vi.spyOn(apiClient, 'get').mockRejectedValueOnce(failure)
    const query = sessionQueryOptions()

    await expect(client.fetchQuery(query)).rejects.toBe(failure)
    expect(client.getQueryState(query.queryKey)).toMatchObject({
      status: 'error',
      data: undefined,
      error: failure,
    })
  })
})
