// Fixed dummy origin: the check must give the same result on the server and in the browser.
const BASE_ORIGIN = 'http://internal.invalid'
const FALLBACK_PATH = '/account'
// Paths that belong to the API proxy and the auth pages, in any case.
const BLOCKED_PATH = /^\/(?:api|auth)(?:\/|$)/i
// Backslash and control characters.
const FORBIDDEN_CHARACTERS = /[\\\p{Cc}]/u

/** Returns a safe path, query and hash on the web origin, or `/account`. */
export function toInternalPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) {
    return FALLBACK_PATH
  }
  if (FORBIDDEN_CHARACTERS.test(value)) return FALLBACK_PATH

  let url: URL
  let decodedPath: string
  try {
    url = new URL(value, BASE_ORIGIN)
    decodedPath = decodeURIComponent(url.pathname)
  } catch {
    return FALLBACK_PATH
  }

  // The path can change in `new URL`: `/.//host` becomes `//host`.
  if (url.origin !== BASE_ORIGIN || url.pathname.startsWith('//')) return FALLBACK_PATH
  if (FORBIDDEN_CHARACTERS.test(decodedPath) || decodedPath.startsWith('//')) return FALLBACK_PATH
  if (BLOCKED_PATH.test(decodedPath)) return FALLBACK_PATH

  return url.pathname + url.search + url.hash
}
