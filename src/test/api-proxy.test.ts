import { getRequestIP } from '@tanstack/react-start/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Route } from '../routes/api/$'

vi.mock('#/env', () => ({ env: { SERVER_URL: 'http://upstream.example.test:4100' } }))
vi.mock('@tanstack/react-start/server', () => ({ getRequestIP: vi.fn() }))

const upstream = vi.fn<typeof fetch>()
const peer = vi.mocked(getRequestIP)
const webOrigin = 'https://web.example.test'

beforeEach(() => {
  vi.stubGlobal('fetch', upstream)
  upstream.mockReset()
  upstream.mockImplementation(async () => new Response(null, { status: 204 }))
  peer.mockReset()
})

afterEach(() => vi.unstubAllGlobals())

async function proxy(request: Request) {
  const handlers = Route.options.server?.handlers
  if (!handlers || typeof handlers === 'function' || typeof handlers.ANY !== 'function') {
    throw new Error('The API route has no method-independent handler.')
  }
  const pathname = new URL(request.url).pathname
  const response = await handlers.ANY({
    request,
    pathname: '/api/$',
    context: undefined,
    params: { _splat: pathname.slice('/api/'.length) },
    next: () => {
      throw new Error('The API proxy unexpectedly continued routing.')
    },
  })
  if (!(response instanceof Response)) {
    throw new Error('The API proxy returned no HTTP response.')
  }
  return response
}

function forwarded() {
  expect(upstream).toHaveBeenCalledTimes(1)
  const [url, options] = upstream.mock.calls[0]
  if (!(url instanceof URL)) throw new Error('Expected an upstream URL.')
  return { url, options, headers: new Headers(options?.headers) }
}

describe('API proxy', () => {
  it('uses the configured upstream and preserves path, query, origin, cookies and the POST body', async () => {
    const body = '{"name":"Test User"}'
    const response = await proxy(
      new Request(`${webOrigin}/api//other.example.test/x?keep=a%2Bb`, {
        method: 'POST',
        body,
        headers: { origin: webOrigin, cookie: 'session=fixture', host: 'other.example.test' },
      }),
    )
    const { url, headers, options } = forwarded()
    expect(url.href).toBe('http://upstream.example.test:4100/api//other.example.test/x?keep=a%2Bb')
    expect(options?.method).toBe('POST')
    expect(options?.redirect).toBe('manual')
    expect(await new Response(options?.body).text()).toBe(body)
    expect(headers.get('origin')).toBe(webOrigin)
    expect(headers.get('cookie')).toBe('session=fixture')
    expect(headers.get('host')).toBeNull()
    expect(response?.status).toBe(204)
  })

  it('strips transport headers in both directions and preserves separate Set-Cookie fields', async () => {
    const cookies = ['session=fixture; Path=/; HttpOnly', 'notice=fixture; Path=/; SameSite=Lax']
    const responseHeaders = new Headers({
      connection: 'keep-alive, X-Upstream-Hop',
      'keep-alive': 'timeout=5',
      'x-upstream-hop': 'drop',
      'transfer-encoding': 'chunked',
      'content-encoding': 'gzip',
      'content-length': '120',
      'cache-control': 'no-store',
      location: '/next',
    })
    for (const cookie of cookies) responseHeaders.append('set-cookie', cookie)
    upstream.mockResolvedValueOnce(
      new Response('redirecting', { status: 302, headers: responseHeaders }),
    )

    const response = await proxy(
      new Request(`${webOrigin}/api/auth/session`, {
        headers: {
          connection: 'keep-alive, X-Client-Hop',
          'x-client-hop': 'drop',
          'keep-alive': 'timeout=5',
          'proxy-authorization': 'fixture',
          expect: '100-continue',
          te: 'trailers',
          'accept-encoding': 'gzip',
        },
      }),
    )
    const { headers } = forwarded()
    for (const name of [
      'connection',
      'x-client-hop',
      'keep-alive',
      'proxy-authorization',
      'expect',
      'te',
    ]) {
      expect(headers.has(name)).toBe(false)
    }
    expect(headers.get('accept-encoding')).toBe('identity')
    expect(response?.status).toBe(302)
    for (const name of [
      'connection',
      'x-upstream-hop',
      'keep-alive',
      'transfer-encoding',
      'content-encoding',
      'content-length',
    ]) {
      expect(response?.headers.has(name)).toBe(false)
    }
    expect(response?.headers.get('location')).toBe('/next')
    expect(response?.headers.get('cache-control')).toBe('no-store')
    expect(response?.headers.getSetCookie()).toEqual(cookies)
    expect(await response?.text()).toBe('redirecting')
  })

  it.each([
    ['::1', '192.0.2.7', '192.0.2.7, ::1'],
    ['192.0.2.8', '192.0.2.7', '192.0.2.7, 192.0.2.8'],
    ['192.0.2.8', undefined, '192.0.2.8'],
    [undefined, '192.0.2.7', null],
    [undefined, undefined, null],
  ])(
    'uses socket address %s with inbound X-Forwarded-For %s',
    async (address, supplied, expected) => {
      peer.mockReturnValue(address)
      const headers = new Headers()
      if (supplied !== undefined) headers.set('x-forwarded-for', supplied)
      await proxy(new Request(`${webOrigin}/api/me`, { headers }))
      expect(peer).toHaveBeenCalledWith()
      expect(forwarded().headers.get('x-forwarded-for')).toBe(expected)
    },
  )

  it('forwards an empty POST and returns a bodyless 204', async () => {
    const response = await proxy(new Request(`${webOrigin}/api/auth/sign-out`, { method: 'POST' }))
    const { options } = forwarded()
    expect(options?.method).toBe('POST')
    expect(options?.body).toBeNull()
    expect(response?.status).toBe(204)
    expect(response?.body).toBeNull()
    expect(await response?.text()).toBe('')
  })

  it.each([
    ['HEAD', 200],
    ['OPTIONS', 204],
  ])('forwards %s for /api/me without adding a body', async (method, status) => {
    upstream.mockResolvedValueOnce(
      new Response(null, { status, headers: { allow: 'GET, HEAD, OPTIONS' } }),
    )
    const response = await proxy(new Request(`${webOrigin}/api/me`, { method }))
    const { url, options } = forwarded()
    expect(url.href).toBe('http://upstream.example.test:4100/api/me')
    expect(options?.method).toBe(method)
    expect(options?.body).toBeNull()
    expect(response?.status).toBe(status)
    expect(response?.headers.get('allow')).toBe('GET, HEAD, OPTIONS')
    expect(response?.body).toBeNull()
  })

  it('forwards the private identity response on GET /api/me', async () => {
    const user = { id: 'fixture-id', email: 'person@example.test', name: 'Test User' }
    upstream.mockResolvedValueOnce(
      Response.json(user, { headers: { 'cache-control': 'no-store' } }),
    )
    const response = await proxy(
      new Request(`${webOrigin}/api/me`, { headers: { cookie: 'session=fixture' } }),
    )
    expect(forwarded().url.pathname).toBe('/api/me')
    expect(response?.status).toBe(200)
    expect(response?.headers.get('cache-control')).toBe('no-store')
    expect(await response?.json()).toEqual(user)
  })

  it('returns 503 with no-store when the upstream is unreachable', async () => {
    upstream.mockRejectedValueOnce(new TypeError('fetch failed'))
    const response = await proxy(new Request(`${webOrigin}/api/auth/session`))
    expect(response?.status).toBe(503)
    expect(response?.headers.get('cache-control')).toBe('no-store')
    expect(await response?.json()).toEqual({ code: 'AUTH_UNAVAILABLE' })
  })
})
