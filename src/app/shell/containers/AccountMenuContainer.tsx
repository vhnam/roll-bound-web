import { useRouter } from '@tanstack/react-router'
import { useRef, type MouseEvent } from 'react'

import { AccountMenu } from '../components/AccountMenu'
import { usePageNavigation } from '../hooks/usePageNavigation'
import { initialsOf } from './initials'

const ACCOUNT_PATH = '/account'

type AccountMenuContainerProps = {
  name: string
  email: string
  collapsed: boolean
  signingOut: boolean
  onSignOut: () => void
}

export function AccountMenuContainer({
  name,
  email,
  collapsed,
  signingOut,
  onSignOut,
}: AccountMenuContainerProps) {
  const router = useRouter()
  const { renderedPath, pendingPath, open } = usePageNavigation()
  // Set by the Account item, read when the menu has closed. A direct focus call in the click handler
  // fails, because the menu takes focus back when it closes later.
  const closedByAccount = useRef(false)
  const trimmedName = name.trim()

  function finalFocus() {
    if (!closedByAccount.current) return true
    closedByAccount.current = false
    const heading = document.querySelector<HTMLElement>('main h1')
    const pageReady = router.state.matches.at(-1)?.pathname === ACCOUNT_PATH
    // Another page: the card keeps focus, and the heading takes it when the page renders.
    return heading && (pageReady || document.activeElement === heading) ? heading : true
  }

  function handleAccountClick(event: MouseEvent) {
    // Ctrl, Cmd, Shift or a non-primary button keeps the browser behavior (new tab or window).
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return
    event.preventDefault()
    closedByAccount.current = true
    open(ACCOUNT_PATH)
  }

  return (
    <AccountMenu
      title={trimmedName || email}
      email={trimmedName ? email : null}
      initials={initialsOf(name, email)}
      collapsed={collapsed}
      isCurrent={renderedPath === ACCOUNT_PATH}
      navigating={pendingPath === ACCOUNT_PATH && renderedPath !== ACCOUNT_PATH}
      signingOut={signingOut}
      accountHref={router.buildLocation({ to: ACCOUNT_PATH }).href}
      onAccountClick={handleAccountClick}
      onSignOut={onSignOut}
      onOpen={() => {
        closedByAccount.current = false
      }}
      finalFocus={finalFocus}
    />
  )
}
