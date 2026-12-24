import { Alert } from './Alert'
import { Button } from './Button'

export function Loading() {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-10 text-slate-600">
      <span
        aria-hidden="true"
        className="size-5 rounded-full border-3 border-brand-100 border-t-brand-600 motion-safe:animate-spin"
      />
      <span>Loading…</span>
    </p>
  )
}

type LoadErrorProps = { error: Error; onRetry: () => void; isRetrying: boolean }

export function LoadError({ error, onRetry, isRetrying }: LoadErrorProps) {
  return (
    <div className="space-y-4">
      <Alert>{error.message}</Alert>
      <Button variant="secondary" onClick={onRetry} disabled={isRetrying}>
        {isRetrying ? 'Trying again…' : 'Try again'}
      </Button>
    </div>
  )
}
