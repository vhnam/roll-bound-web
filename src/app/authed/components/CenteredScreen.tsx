import type { ReactNode } from 'react'

export function CenteredScreen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center p-6">
      {children}
    </main>
  )
}
