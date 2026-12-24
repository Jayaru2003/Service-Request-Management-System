import { Link } from 'react-router'
import { Icon, type IconName } from '../components/Icon'
import { LoadError, Loading } from '../components/LoadState'
import { STATUSES, useRequests, useStatusCount, type Status } from './requests'
import { RequestTable } from './RequestTable'

const TILES: Record<Status, { color: string; icon: IconName }> = {
  PENDING: { color: 'bg-sun', icon: 'clock' },
  IN_PROGRESS: { color: 'bg-brand-300', icon: 'progress' },
  RESOLVED: { color: 'bg-mint', icon: 'check' },
  CANCELLED: { color: 'bg-[#e2e8f0]', icon: 'cross' },
}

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
        <h2 className="text-2xl font-bold tracking-tight text-heading">{title}</h2>
        <Link
          to={`/requests?${new URLSearchParams(params)}`}
          className="text-sm font-medium text-link underline"
        >
          See all
        </Link>
      </div>
      <ShortList params={params} emptyText={emptyText} showOwner={showOwner} />
    </>
  )
}

function StatusTile({ status }: { status: Status }) {
  const { data } = useStatusCount(status)
  const { color, icon } = TILES[status]
  return (
    <li>
      <Link
        to={`/requests?status=${status}`}
        className="block rounded-2xl text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 motion-safe:hover:-translate-y-1"
      >
        {/* The notches would also cut into the focus outline, so they belong to an inner element. */}
        <span className={`block rounded-2xl p-5 ticket ${color}`}>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Icon name={icon} />
            {STATUSES[status]}
          </span>{' '}
          <span className="mt-4 block border-t-2 border-dashed border-ink/25 pt-3 text-4xl font-bold tabular-nums">
            {data?.totalItems ?? '–'}
          </span>
        </span>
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
      <p className="rounded-2xl border-2 border-dashed border-brand-300 bg-surface p-10 text-center">{emptyText}</p>
    )
  }
  return <RequestTable requests={data.items} showOwner={showOwner} />
}
