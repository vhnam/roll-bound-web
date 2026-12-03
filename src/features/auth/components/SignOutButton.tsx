import { Button } from '#/shared/components/ui/button'

type SignOutButtonProps = { label: string; pending: boolean; onClick: () => void }

export function SignOutButton({ label, pending, onClick }: SignOutButtonProps) {
  return (
    <div className="flex items-center gap-3">
      <Button variant="outline" size="sm" disabled={pending} onClick={onClick}>
        {label}
      </Button>
      <output className="text-sm text-muted-foreground">{pending ? 'Signing out' : ''}</output>
    </div>
  )
}
