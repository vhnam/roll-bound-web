import { useRouter } from '@tanstack/react-router'

import { Alert, AlertDescription, AlertTitle } from '#/shared/components/ui/alert'
import { Button } from '#/shared/components/ui/button'

import { CenteredScreen } from '../components/CenteredScreen'

export function SessionErrorContainer() {
  const router = useRouter()

  return (
    <CenteredScreen>
      <Alert variant="destructive">
        <AlertTitle>Could not check your session</AlertTitle>
        <AlertDescription>
          <Button variant="outline" size="sm" onClick={() => void router.invalidate()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    </CenteredScreen>
  )
}
