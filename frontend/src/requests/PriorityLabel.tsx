import { PRIORITIES, type Priority } from './requests'

const COLORS: Record<Priority, string> = { LOW: 'bg-slate-400', MEDIUM: 'bg-sun', HIGH: 'bg-tomato' }

export function PriorityLabel({ priority }: { priority: Priority }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${COLORS[priority]}`} />
      {PRIORITIES[priority]}
    </span>
  )
}
