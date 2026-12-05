import { useState } from 'react'

import { SIDEBAR_COLLAPSED_STORAGE_KEY } from '../constants/shell.constants'

// Storage can throw (blocked or full). The sidebar then starts expanded and still works.
function readCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function useSidebarCollapsed() {
  // Lazy initializer: the first painted frame already has the stored width.
  const [collapsed, setCollapsedState] = useState(readCollapsed)

  const setCollapsed = (next: boolean) => {
    setCollapsedState(next)
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next))
    } catch {
      // Not stored: the choice lasts until reload.
    }
  }

  return [collapsed, setCollapsed] as const
}
