import { Link, Navigate } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { ButtonLink } from '../components/Button'
import { LoadError, Loading } from '../components/LoadState'
import { Page } from '../components/Page'
import { STATUSES, useRequests, type Status } from '../requests/requests'
import { RequestTable } from '../requests/RequestTable'

export function DashboardPage() {
  const { data: user } = useCurrentUser()
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  return (
    <Page title={`Welcome, ${user?.name}`} actions={<ButtonLink to="/requests/new">New request</ButtonLink>}>
      <ul aria-label="Requests by status" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(Object.keys(STATUSES) as Status[]).map((status) => (
          <StatusTile key={status} status={status} />
        ))}
      </ul>
      <div className="mt-10 mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Latest requests</h2>
        <Link to="/requests" className="text-sm font-medium text-indigo-700 underline">
          See all
        </Link>
      </div>
      <LatestRequests />
    </Page>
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

function LatestRequests() {
  const { data, error, refetch, isFetching } = useRequests({ limit: '5' })
  if (error) return <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
  if (!data) return <Loading />
  if (data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
        You have no requests yet. Create one when you need help.
      </p>
    )
  }
  return <RequestTable requests={data.items} />
}
