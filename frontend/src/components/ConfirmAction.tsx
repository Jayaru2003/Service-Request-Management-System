import { useState, type ReactNode } from 'react'
import { Button } from './Button'
import { focusContent } from './focus'

type ConfirmActionProps = {
  label: string
  /** Says what will happen, so people can decide. */
  question: string
  confirmLabel: string
  dismissLabel?: string
  isDangerous?: boolean
  isPending?: boolean
  disabled?: boolean
  /** Extra fields to fill in before confirming. The first one should take the focus. */
  children?: ReactNode
  onConfirm: () => void
}

/** A button that asks before acting. The page reports the outcome, because the button may be gone by then. */
export function ConfirmAction({
  label,
  question,
  confirmLabel,
  dismissLabel = 'Go back',
  isDangerous = false,
  isPending = false,
  disabled = false,
  children,
  onConfirm,
}: ConfirmActionProps) {
  const [isAsking, setIsAsking] = useState(false)
  const [wasDismissed, setWasDismissed] = useState(false)

  if (!isAsking) {
    return (
      <Button
        variant="secondary"
        autoFocus={wasDismissed} // Returns keyboard users to where they were
        disabled={disabled || isPending}
        onClick={() => setIsAsking(true)}
      >
        {isPending ? 'Saving…' : label}
      </Button>
    )
  }
  return (
    <section
      aria-label={`Confirm: ${label}`}
      className={`w-full space-y-4 rounded-2xl border bg-surface p-4 ${isDangerous ? 'border-red-200' : 'border-slate-300'}`}
    >
      <p className="text-heading">{question}</p>
      {children}
      <div className="flex flex-wrap gap-3">
        <Button
          variant={isDangerous ? 'danger' : 'primary'}
          autoFocus={!children}
          disabled={disabled}
          onClick={() => {
            setIsAsking(false)
            focusContent()
            onConfirm()
          }}
        >
          {confirmLabel}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setIsAsking(false)
            setWasDismissed(true)
          }}
        >
          {dismissLabel}
        </Button>
      </div>
    </section>
  )
}
