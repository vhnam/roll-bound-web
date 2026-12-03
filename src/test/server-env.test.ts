import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('SERVER_URL', () => {
  it.each(['http://127.0.0.1:4000', 'http://[::1]:4000', 'https://upstream.example.test'])(
    'accepts the HTTP(S) origin %s from process.env',
    async (origin) => {
      vi.stubEnv('SERVER_URL', origin)
      const { env } = await import('../env')
      expect(env.SERVER_URL).toBe(origin)
    },
  )

  it.each([
    undefined,
    '',
    'upstream.example.test',
    'ftp://upstream.example.test',
    'https://upstream.example.test/',
    'https://upstream.example.test/api',
    'https://upstream.example.test?query=1',
    'https://upstream.example.test#fragment',
    'https://fixture@upstream.example.test',
  ])('rejects an invalid origin %s', async (value) => {
    vi.stubEnv('SERVER_URL', value)
    await expect(import('../env')).rejects.toThrow()
  })

  it('reports a rejected URL without logging its password', async () => {
    const password = ['validation', 'fixture', 'marker'].join('-')
    vi.stubEnv('SERVER_URL', `https://fixture:${password}@upstream.example.test`)

    const result = await import('../env').catch((error: unknown) => error)
    if (!(result instanceof Error)) throw new Error('Expected SERVER_URL validation to fail.')
    const diagnostics = JSON.stringify([result.message, ...vi.mocked(console.error).mock.calls])
    expect(diagnostics).toContain('SERVER_URL')
    expect(diagnostics).not.toContain(password)
  })
})
