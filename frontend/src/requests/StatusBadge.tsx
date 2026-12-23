import { STATUSES, type Status } from './requests'

const STYLES: Record<Status, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  IN_PROGRESS: 'bg-blue-100 text-blue-900',
  RESOLVED: 'bg-green-100 text-green-900',
  CANCELLED: 'bg-slate-200 text-slate-800',
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STYLES[status]}`}>
      {STATUSES[status]}
    </span>
  )
}
