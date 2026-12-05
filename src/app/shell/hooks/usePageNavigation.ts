import { useMatches, useRouter, useRouterState } from '@tanstack/react-router'
import { useRef } from 'react'

function focusPageHeading() {
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
}

/**
 * Opens a page, then focuses its `h1` after the router rendered it. Only the latest request moves
 * focus. A failed, replaced or redirected navigation drops the request. The rendered page and the
 * pending page come from the router, not from the link state.
 */
export function usePageNavigation() {
  const router = useRouter()
  const renderedPath = useMatches({ select: (matches) => matches.at(-1)?.pathname })
  const pendingPath = useRouterState({
    select: (state) => (state.status === 'pending' ? state.location.pathname : undefined),
  })
  const latest = useRef<object | null>(null)

  function open(to: string) {
    latest.current = null
    // The page is on screen and no other navigation is pending: no navigation and no history entry.
    // A pending navigation away from it must be replaced, so that only the latest choice opens.
    if (router.state.matches.at(-1)?.pathname === to && router.state.location.pathname === to)
      return

    const request = {}
    latest.current = request
    const drop = () => {
      if (latest.current === request) latest.current = null
      unsubscribe()
    }
    const unsubscribe = router.subscribe('onRendered', (event) => {
      const isLatest = latest.current === request
      drop()
      if (isLatest && event.toLocation.pathname === to) focusPageHeading()
    })
    router.navigate({ to }).then(() => {
      if (router.state.location.pathname !== to) drop()
    }, drop)
  }

  return { renderedPath, pendingPath, open }
}
