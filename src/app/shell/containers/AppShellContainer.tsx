import { useMatches } from '@tanstack/react-router'
import { useRef, type ReactNode } from 'react'

import { SidebarProvider } from '#/shared/components/ui/sidebar'

import { AppSidebar } from '../components/AppSidebar'
import { AppTopBar } from '../components/AppTopBar'
import { AccountMenuContainer } from './AccountMenuContainer'

type AppShellContainerProps = {
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  user: { name: string; email: string }
  signingOut: boolean
  onSignOut: () => void
  children: ReactNode
}

export function AppShellContainer({
  collapsed,
  onCollapsedChange,
  user,
  signingOut,
  onSignOut,
  children,
}: AppShellContainerProps) {
  const mainRef = useRef<HTMLElement>(null)
  // The last rendered match, not the location: the old page keeps its name while the new one loads.
  const pageName = useMatches({ select: (matches) => matches.at(-1)?.staticData.pageName })

  return (
    <SidebarProvider
      data-app-shell=""
      open={!collapsed}
      onOpenChange={(open) => onCollapsedChange(!open)}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Skip to main content
      </a>
      <AppSidebar
        account={
          <AccountMenuContainer
            name={user.name}
            email={user.email}
            collapsed={collapsed}
            signingOut={signingOut}
            onSignOut={onSignOut}
          />
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopBar
          collapsed={collapsed}
          onToggle={() => onCollapsedChange(!collapsed)}
          pageName={pageName}
        />
        <main ref={mainRef} id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <div className="mx-auto w-full max-w-[1280px] p-8">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  )
}
