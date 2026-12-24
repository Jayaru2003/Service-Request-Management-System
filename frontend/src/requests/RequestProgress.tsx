import { Icon, type IconName } from '../components/Icon'
import { STATUSES, useHistory, type ServiceRequest, type Status } from './requests'

const ICONS: Record<Status, IconName> = {
  PENDING: 'clock',
  IN_PROGRESS: 'progress',
  RESOLVED: 'check',
  CANCELLED: 'cross',
}

/** Where the request is on its way to being resolved, or where it stopped. */
export function RequestProgress({ request: { status }, id }: { request: ServiceRequest; id: string }) {
  const { data: history = [] } = useHistory(id)
  const wasStarted = history.some(({ from, to }) => from === 'IN_PROGRESS' || to === 'IN_PROGRESS')
  const steps: Status[] =
    status === 'CANCELLED'
      ? ['PENDING', ...(wasStarted ? (['IN_PROGRESS'] as const) : []), 'CANCELLED']
      : ['PENDING', 'IN_PROGRESS', 'RESOLVED']
  const current = steps.indexOf(status)

  return (
    <ol
      aria-label="Progress"
      className="isolate flex rounded-2xl border border-slate-200 bg-surface px-2 py-5 text-center text-sm sm:px-6"
    >
      {steps.map((step, index) => {
        const isDone = index < current
        const isCurrent = index === current
        return (
          <li key={step} aria-current={isCurrent ? 'step' : undefined} className="relative min-w-0 flex-1">
            {index > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-5 right-1/2 h-0.5 w-full -translate-y-1/2 ${index <= current ? 'bg-brand-600' : 'bg-slate-300'}`}
              />
            )}
            <span className={`relative z-10 mx-auto flex size-10 items-center justify-center rounded-full ${circle(step, isCurrent, isDone)}`}>
              <Icon name={isDone ? 'check' : ICONS[step]} />
            </span>
            <span className={`mt-2 block ${isCurrent ? 'font-bold text-heading' : 'text-slate-600'}`}>
              {STATUSES[step]}
              {isDone && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function circle(step: Status, isCurrent: boolean, isDone: boolean): string {
  if (isDone) return 'bg-brand-600 text-white'
  if (!isCurrent) return 'border-2 border-slate-300 bg-surface text-slate-600'
  // The same colours as the status tiles on the dashboard.
  return { PENDING: 'bg-sun', IN_PROGRESS: 'bg-brand-300', RESOLVED: 'bg-mint', CANCELLED: 'bg-[#e2e8f0]' }[step] + ' text-ink'
}
