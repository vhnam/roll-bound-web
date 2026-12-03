import { createFileRoute } from '@tanstack/react-router'
import { getRequestIP } from '@tanstack/react-start/server'

import { env } from '#/env'
import { AuthErrorCode } from '#/features/auth'

const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]
const NO_BODY_STATUS = [204, 205, 304]

/** Copy headers, drop hop-by-hop ones and each header that `Connection` names. */
function stripHopByHop(source: Headers, extra: string[] = []) {
  const named = (source.get('connection') ?? '').split(',').map((name) => name.trim().toLowerCase())
  const drop = new Set([...HOP_BY_HOP, ...extra, ...named])
  const result = new Headers()
  for (const [name, value] of source) {
    if (name !== 'set-cookie' && !drop.has(name)) result.append(name, value)
  }
  // Iteration may merge Set-Cookie. getSetCookie keeps each one separate.
  if (!drop.has('set-cookie')) {
    for (const cookie of source.getSetCookie()) result.append('set-cookie', cookie)
  }
  return result
}

function unavailable() {
  return Response.json(
    { code: AuthErrorCode.AUTH_UNAVAILABLE },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  )
}

async function proxy({ request }: { request: Request }) {
  const incoming = new URL(request.url)
  // Take only path and query. The request never selects the host.
  const target = new URL(env.SERVER_URL)
  target.pathname = incoming.pathname
  target.search = incoming.search
  if (target.origin !== new URL(env.SERVER_URL).origin) return unavailable()

  const headers = stripHopByHop(request.headers, ['host', 'expect'])
  headers.set('accept-encoding', 'identity')
  // Only the socket address is trusted. A client value is dropped when it is unknown.
  const peer = getRequestIP()
  const forwarded = headers.get('x-forwarded-for')
  if (peer) headers.set('x-forwarded-for', forwarded ? `${forwarded}, ${peer}` : peer)
  else headers.delete('x-forwarded-for')

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      // @ts-expect-error `duplex` is required for a streamed body and missing from the DOM types.
      duplex: 'half',
      redirect: 'manual',
      signal: request.signal,
    })
    const responseHeaders = stripHopByHop(upstream.headers, ['content-encoding', 'content-length'])
    return new Response(NO_BODY_STATUS.includes(upstream.status) ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    })
  } catch {
    return unavailable()
  }
}

export const Route = createFileRoute('/api/$')({
  server: { handlers: { ANY: proxy } },
})
