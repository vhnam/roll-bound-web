import { afterEach, expect, it, vi } from 'vitest'

import { getRouter } from '../router'

vi.mock('#/env', () => ({ env: { SERVER_URL: 'http://127.0.0.1:43105' } }))

afterEach(() => vi.unstubAllGlobals())

it('creates an independent store per router and opens no channel during server setup', () => {
  expect(typeof window).toBe('undefined')
  const channel = vi.fn(function () {})
  vi.stubGlobal('BroadcastChannel', channel)
  const first = getRouter().options.context
  const second = getRouter().options.context

  first.authUiStore.getState().setSignOutUnconfirmed(true)
  expect(first.authUiStore.getState().signOutUnconfirmed).toBe(true)
  expect(second.authUiStore.getState().signOutUnconfirmed).toBe(false)
  expect(second.authUiStore).not.toBe(first.authUiStore)
  expect(second.queryClient).not.toBe(first.queryClient)
  expect(channel).not.toHaveBeenCalled()
})
