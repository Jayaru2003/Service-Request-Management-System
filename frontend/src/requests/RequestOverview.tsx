import { Link } from 'react-router'
import { LoadError, Loading } from '../components/LoadState'
import { STATUSES, useRequests, type Status } from './requests'
import { RequestTable } from './RequestTable'

type RequestOverviewProps = {
  title: string
  /** Which requests to show under the counts, as API parameters. */
  params: Record<string, string>
  emptyText: string
  showOwner?: boolean
}

/** The body of both dashboards: counts by status, then a short list. */
export function RequestOverview({ title, params, emptyText, showOwner }: RequestOverviewProps) {
  return (
    <>
      <ul aria-label="Requests by status" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(Object.keys(STATUSES) as Status[]).map((status) => (
          <StatusTile key={status} status={status} />
        ))}
      </ul>
      <div className="mt-10 mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <Link
          to={`/requests?${new URLSearchParams(params)}`}
          className="text-sm font-medium text-indigo-700 underline"
        >
          See all
        </Link>
      </div>
      <ShortList params={params} emptyText={emptyText} showOwner={showOwner} />
    </>
  )
}

function StatusTile({ status }: { status: Status }) {
  const { data } = useRequests({ status, limit: '1' })
  return (
    <li>
      <Link
        to={`/requests?status=${status}`}
        className="block rounded-lg border border-slate-200 bg-white p-4 hover:border-indigo-300"
      >
        <span className="block text-sm">{STATUSES[status]}</span>{' '}
        <span className="mt-1 block text-2xl font-semibold text-slate-900">{data?.totalItems ?? '–'}</span>
      </Link>
    </li>
  )
}

function ShortList({ params, emptyText, showOwner }: Omit<RequestOverviewProps, 'title'>) {
  const { data, error, refetch, isFetching } = useRequests({ ...params, limit: '5' })
  if (error) return <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
  if (!data) return <Loading />
  if (data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">{emptyText}</p>
    )
  }
  return <RequestTable requests={data.items} showOwner={showOwner} />
}
