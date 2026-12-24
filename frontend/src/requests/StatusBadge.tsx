import { Badge, type BadgeColor } from '../components/Badge'
import { STATUSES, type Status } from './requests'

const COLORS: Record<Status, BadgeColor> = {
  PENDING: 'amber',
  IN_PROGRESS: 'blue',
  RESOLVED: 'green',
  CANCELLED: 'slate',
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge color={COLORS[status]}>{STATUSES[status]}</Badge>
}
