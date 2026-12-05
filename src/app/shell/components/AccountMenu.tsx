import { IconLoader2, IconLogout, IconSelector, IconUser } from '@tabler/icons-react'
import { useState, type MouseEvent } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/shared/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/shared/components/ui/tooltip'

type AccountMenuProps = {
  /** The name, or the email when the name is empty. */
  title: string
  /** Null when the name is empty: the email shows once. */
  email: string | null
  initials: string
  collapsed: boolean
  isCurrent: boolean
  navigating: boolean
  signingOut: boolean
  accountHref: string
  onAccountClick: (event: MouseEvent) => void
  onSignOut: () => void
  onOpen: () => void
  finalFocus: () => boolean | HTMLElement
}

export function AccountMenu({
  title,
  email,
  initials,
  collapsed,
  isCurrent,
  navigating,
  signingOut,
  accountHref,
  onAccountClick,
  onSignOut,
  onOpen,
  finalFocus,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false)
  const busy = navigating || signingOut
  const accessibleName = ['Account', title, email].filter(Boolean).join(', ')

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) onOpen()
      }}
    >
      <Tooltip disabled={!collapsed || open}>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={signingOut ? `${accessibleName}, Signing out…` : accessibleName}
              aria-busy={busy || undefined}
              data-current={isCurrent || undefined}
              className="flex w-full items-center gap-2 p-2 text-left text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-current:bg-sidebar-accent data-current:font-medium data-current:shadow-[inset_3px_0_0_var(--sidebar-foreground)] data-popup-open:bg-sidebar-accent group-data-[collapsible=icon]:justify-center"
            />
          }
        >
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center bg-sidebar-primary text-xs font-medium text-sidebar-primary-foreground"
          >
            {busy ? (
              <IconLoader2 className="size-4 animate-spin motion-reduce:animate-none" />
            ) : (
              initials
            )}
          </span>
          <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            {signingOut ? (
              <span className="block truncate">Signing out…</span>
            ) : (
              <>
                <span className="block truncate">{title}</span>
                {email ? (
                  <span className="block truncate text-xs text-muted-foreground">{email}</span>
                ) : null}
              </>
            )}
          </span>
          <IconSelector
            aria-hidden="true"
            className="size-4 shrink-0 group-data-[collapsible=icon]:hidden"
          />
        </TooltipTrigger>
        <TooltipContent side="right">{signingOut ? 'Signing out…' : title}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        side="right"
        align="end"
        sideOffset={16}
        className="w-64"
        finalFocus={finalFocus}
      >
        {collapsed ? (
          <div className="p-2 text-xs wrap-anywhere">
            <p className="font-medium">{title}</p>
            {email ? <p className="text-muted-foreground">{email}</p> : null}
          </div>
        ) : null}
        <DropdownMenuItem
          // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- the item supplies the link text
          render={<a href={accountHref} />}
          aria-current={isCurrent ? 'page' : undefined}
          className="aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:shadow-[inset_3px_0_0_var(--foreground)]"
          onClick={onAccountClick}
        >
          <IconUser aria-hidden="true" />
          Account
        </DropdownMenuItem>
        <DropdownMenuSeparator className="mx-0" />
        <DropdownMenuItem onClick={onSignOut}>
          <IconLogout aria-hidden="true" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
