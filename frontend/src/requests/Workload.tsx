import { useStatusCount } from './requests'

/** What the admins still have to do, in a sentence and as a bar. */
export function Workload() {
  const pending = useStatusCount('PENDING').data?.totalItems
  const inProgress = useStatusCount('IN_PROGRESS').data?.totalItems
  if (pending === undefined || inProgress === undefined) {
    return <p className="text-lg">See what is waiting and keep requests moving.</p>
  }

  const open = pending + inProgress
  if (open === 0) return <p className="text-lg">All caught up. No requests are open.</p>
  return (
    <div className="max-w-md space-y-4">
      <p className="text-lg text-balance">
        {open === 1 ? '1 request is open' : `${open} requests are open`}, and {pending} still{' '}
        {pending === 1 ? 'needs' : 'need'} someone to start work.
      </p>
      <div aria-hidden="true" className="flex h-4 gap-1 overflow-hidden rounded-full">
        {pending > 0 && <span className="bg-sun" style={{ flexGrow: pending }} />}
        {inProgress > 0 && <span className="bg-brand-300" style={{ flexGrow: inProgress }} />}
      </div>
    </div>
  )
}
