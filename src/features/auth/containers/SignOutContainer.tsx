import { SignOutButton } from '../components/SignOutButton'
import { useSignOut } from '../hooks/useSignOut'
import type { AuthUiStore } from '../store/auth-ui.store'

type SignOutContainerProps = {
  store: AuthUiStore
  onSignedOut: () => void
  label?: string
}

export function SignOutContainer({
  store,
  onSignedOut,
  label = 'Sign out',
}: SignOutContainerProps) {
  const { submit, pending } = useSignOut({ store, onSignedOut })

  return <SignOutButton label={label} pending={pending} onClick={() => void submit()} />
}
