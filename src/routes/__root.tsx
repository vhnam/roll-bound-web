import type { QueryClient } from '@tanstack/react-query'
import { HeadContent, Scripts, createRootRouteWithContext } from '@tanstack/react-router'
import type { PropsWithChildren } from 'react'

import type { AuthUiStore } from '#/features/auth'
import { Toaster } from '#/shared/components/ui/toast.tsx'

import appCss from '#/styles.css?url'

interface RouterContext {
  queryClient: QueryClient
  authUiStore: AuthUiStore
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Rollbound',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Toaster>{children}</Toaster>
        <Scripts />
      </body>
    </html>
  )
}
