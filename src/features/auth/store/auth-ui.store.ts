import { createStore } from 'zustand/vanilla'

type AuthUiState = {
  /** A sign-out request failed, so the server may still hold the session. */
  signOutUnconfirmed: boolean
  setSignOutUnconfirmed: (value: boolean) => void
}

/** One store per router, in memory. It holds no session, user or credential data. */
export const createAuthUiStore = () =>
  createStore<AuthUiState>()((set) => ({
    signOutUnconfirmed: false,
    setSignOutUnconfirmed: (value) => set({ signOutUnconfirmed: value }),
  }))

export type AuthUiStore = ReturnType<typeof createAuthUiStore>
