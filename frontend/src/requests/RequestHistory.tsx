import type { ReactNode } from 'react'
import { DateTime } from '../components/DateTime'
import { LoadError, Loading } from '../components/LoadState'
import { useHistory, type ServiceRequest } from './requests'
import { StatusBadge } from './StatusBadge'

/** Who changed the status and when, oldest first. */
export function RequestHistory({ request, id }: { request: ServiceRequest; id: string }) {
  const { data: changes, error, refetch, isFetching } = useHistory(id)

  // Requests from before history was recorded can start in the middle of the workflow.
  const firstKnownStatus = changes?.[0]?.from ?? request.status

  return (
    <section>
      <h2 id="history" className="mb-3 text-xl font-bold tracking-tight text-heading">
        History
      </h2>
      {changes ? (
        <ol aria-labelledby="history" className="space-y-4 border-l-2 border-brand-100 pl-5 text-sm">
          <Step at={request.createdAt}>
            <span className="font-medium text-heading">Request created</span> by {request.owner.name}
          </Step>
          {firstKnownStatus !== 'PENDING' && <li>Earlier status changes were not recorded.</li>}
          {changes.map((change) => (
            <Step key={change.id} at={change.changedAt}>
              <StatusBadge status={change.to} /> by {change.changedBy}
              {change.message && (
                <p className="mt-2 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 whitespace-pre-wrap text-heading">
                  {change.message}
                </p>
              )}
            </Step>
          ))}
        </ol>
      ) : error ? (
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
      ) : (
        <Loading />
      )}
    </section>
  )
}

function Step({ at, children }: { at: string; children: ReactNode }) {
  return (
    <li className="break-words">
      {children}
      <span className="mt-1 block text-slate-600">
        <DateTime value={at} />
      </span>
    </li>
  )
}
