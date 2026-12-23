import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { User } from '../auth/useAuth'
import { Button } from '../components/Button'
import { ConfirmAction } from '../components/ConfirmAction'
import { TextAreaField } from '../components/fields'
import { focusContent } from '../components/focus'
import { useCancelRequest, useChangeStatus, type RequestPageState, type ServiceRequest } from './requests'
import { canCancel } from './rules'

/** Moves a request along the workflow. Admins see every allowed step, and owners can only cancel. */
export function StatusActions({ request, id, user }: { request: ServiceRequest; id: string; user: User }) {
  const cancel = useCancelRequest(id)
  const change = useChangeStatus(id)
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const isPending = cancel.isPending || change.isPending
  const isAdmin = user.role === 'ADMIN'

  if (!canCancel(request)) return null

  // The details page shows the outcome, because the buttons change with the status.
  const report = (notice: string) => ({
    onSuccess: () => show({ notice }),
    onError: (error: Error) => show({ problem: `The request was not changed. ${error.message}` }),
  })
  const show = (state: RequestPageState) => navigate('.', { replace: true, state })

  return (
    <div className="flex flex-wrap gap-3">
      {isAdmin && request.status === 'PENDING' && (
        <Button
          disabled={isPending}
          onClick={() => {
            focusContent()
            change.mutate('IN_PROGRESS', report('The request is now in progress.'))
          }}
        >
          Start work
        </Button>
      )}
      {isAdmin && request.status === 'IN_PROGRESS' && (
        <ConfirmAction
          label="Mark as resolved"
          question="Mark this request as resolved? You cannot reopen it afterwards."
          confirmLabel="Yes, it is resolved"
          disabled={isPending}
          onConfirm={() => change.mutate('RESOLVED', report('The request was resolved.'))}
        />
      )}
      <ConfirmAction
        label="Cancel request"
        question="Cancel this request? You cannot reopen it afterwards."
        confirmLabel="Yes, cancel it"
        dismissLabel="Keep it"
        isDangerous
        disabled={isPending}
        onConfirm={() => cancel.mutate(message.trim(), report('The request was cancelled.'))}
      >
        <TextAreaField
          label="Message (optional)"
          hint={`Up to 500 characters. ${isAdmin ? 'The owner' : 'The support team'} can read it in the history.`}
          rows={3}
          maxLength={500}
          autoFocus
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </ConfirmAction>
    </div>
  )
}
