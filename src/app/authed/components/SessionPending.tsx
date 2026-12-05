import { CenteredScreen } from './CenteredScreen'

export function SessionPending() {
  return (
    <CenteredScreen>
      <output className="text-sm text-muted-foreground">Checking your session</output>
    </CenteredScreen>
  )
}
