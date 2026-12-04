import { QueryClient } from '@tanstack/react-query'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'

import { setupSessionEvents } from '#/app/session-events'
import { createAuthUiStore } from '#/features/auth'

import { routeTree } from './routeTree.gen'

export function getRouter() {
  // New client per router, so SSR requests never share cache.
  const queryClient = new QueryClient()
  // Same for the auth UI state: one store per router, never a module-level instance.
  const authUiStore = createAuthUiStore()

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient, authUiStore },
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  })

  setupRouterSsrQueryIntegration({ router, queryClient })

  // A server request has no channel and no subscription.
  if (typeof window !== 'undefined') setupSessionEvents({ router, queryClient, authUiStore })

  return router
}

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    pageName?: string
  }

  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
