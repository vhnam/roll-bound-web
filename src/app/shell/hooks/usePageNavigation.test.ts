import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

import { usePageNavigation } from './usePageNavigation'

const { useRouter } = vi.hoisted(() => ({ useRouter: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useRouter,
  useMatches: vi.fn(),
  useRouterState: vi.fn(),
}))

afterEach(() => vi.unstubAllGlobals())

type RenderListener = (event: { toLocation: { pathname: string } }) => void

function setup(renderedPath = '/fixture', pendingPath = renderedPath) {
  const listeners = new Set<RenderListener>()
  const focus = vi.fn()
  vi.stubGlobal('document', { querySelector: () => ({ focus }) })
  const router = {
    state: { matches: [{ pathname: renderedPath }], location: { pathname: pendingPath } },
    navigate: vi.fn<(options: { to: string }) => Promise<void>>().mockResolvedValue(undefined),
    subscribe: vi.fn((_: 'onRendered', listener: RenderListener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }),
  }
  useRouter.mockReturnValue(router)
  let result: ReturnType<typeof usePageNavigation> | undefined

  function Harness() {
    result = usePageNavigation()
    return null
  }

  renderToString(createElement(Harness))
  if (!result) throw new Error('The navigation hook did not render.')
  return {
    open: result.open,
    router,
    listeners,
    focus,
    render: (pathname: string) => {
      router.state.matches = [{ pathname }]
      router.state.location.pathname = pathname
      for (const listener of listeners) listener({ toLocation: { pathname } })
    },
  }
}

it('focuses only the latest requested page and removes the listeners', () => {
  const { open, focus, listeners, render } = setup()
  open('/superseded')
  open('/account')
  render('/account')
  render('/superseded')

  expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
  expect(listeners.size).toBe(0)
})

it('drops a failed navigation without focusing a later visit', async () => {
  const { open, router, focus, listeners, render } = setup()
  router.navigate.mockRejectedValueOnce(new Error('Navigation failed'))
  open('/account')
  await vi.waitFor(() => expect(listeners.size).toBe(0))
  render('/account')

  expect(focus).not.toHaveBeenCalled()
})

it.each(['/replacement', '/auth/sign-in'])(
  'does not focus %s after replacement or redirect',
  (path) => {
    const { open, focus, listeners, render } = setup()
    open('/account')
    render(path)
    render('/account')

    expect(focus).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
  },
)

it('leaves an already rendered current page alone', () => {
  const { open, router, listeners } = setup('/account')
  open('/account')

  expect(router.navigate).not.toHaveBeenCalled()
  expect(listeners.size).toBe(0)
})

it('replaces a pending navigation away from the rendered page', () => {
  const { open, router, focus, render } = setup('/account', '/fixture')
  open('/account')
  expect(router.navigate).toHaveBeenCalledExactlyOnceWith({ to: '/account' })

  render('/account')
  expect(focus).toHaveBeenCalledTimes(1)
})
