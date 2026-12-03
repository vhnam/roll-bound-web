import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** `false` on the server and during hydration, then `true`. Gives no hydration warning. */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
