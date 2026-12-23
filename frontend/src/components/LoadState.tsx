import { Alert } from './Alert'
import { Button } from './Button'

export function Loading() {
  return (
    <p role="status" className="py-10 text-center text-slate-600">
      Loading…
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
