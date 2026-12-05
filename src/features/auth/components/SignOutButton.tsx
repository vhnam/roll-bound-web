import { Button } from '#/shared/components/ui/button'

type SignOutButtonProps = { label: string; pending: boolean; onClick: () => void }

export function SignOutButton({ label, pending, onClick }: SignOutButtonProps) {
  return (
    <div>
      <Button variant="outline" size="sm" disabled={pending} onClick={onClick}>
        {pending ? 'Signing out…' : label}
      </Button>
      <output className="sr-only">{pending ? 'Signing out' : ''}</output>
    </div>
  )
}
