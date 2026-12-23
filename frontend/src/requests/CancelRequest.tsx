import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { useCancelRequest, type RequestPageState } from './requests'

/** Asks for confirmation in the page, because a cancelled request cannot be reopened. */
export function CancelRequest({ id }: { id: string }) {
  const [isAsking, setIsAsking] = useState(false)
  const cancel = useCancelRequest(id)
  const navigate = useNavigate()
  // The page shows the outcome, because this component disappears when the request can no longer be cancelled.
  const report = (state: RequestPageState) => navigate('.', { replace: true, state })

  if (!isAsking) {
    return (
      <Button variant="secondary" onClick={() => setIsAsking(true)}>
        Cancel request
      </Button>
    )
  }
  return (
    <section aria-label="Confirm cancellation" className="space-y-4 rounded-lg border border-red-200 bg-white p-4">
      <p className="text-slate-900">Cancel this request? You cannot reopen it afterwards.</p>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="danger"
          autoFocus
          disabled={cancel.isPending}
          onClick={() =>
            cancel.mutate(undefined, {
              onSuccess: () => report({ notice: 'Your request was cancelled.' }),
              onError: (error) => report({ problem: `The request was not cancelled. ${error.message}` }),
            })
          }
        >
          {cancel.isPending ? 'Cancelling…' : 'Yes, cancel it'}
        </Button>
        <Button variant="secondary" disabled={cancel.isPending} onClick={() => setIsAsking(false)}>
          Keep it
        </Button>
      </div>
    </section>
  )
}
