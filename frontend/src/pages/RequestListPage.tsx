import { useSearchParams } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { Button, ButtonLink } from '../components/Button'
import { LoadError, Loading } from '../components/LoadState'
import { Page } from '../components/Page'
import { Pagination } from '../components/Pagination'
import { RequestFilters } from '../requests/RequestFilters'
import { useRequests } from '../requests/requests'
import { RequestTable } from '../requests/RequestTable'

/** The filters and page live in the address bar, so Back, reload and shared links keep them. */
export function RequestListPage() {
  const { data: user } = useCurrentUser()
  const [searchParams, setSearchParams] = useSearchParams()
  const { page = '1', ...filters } = Object.fromEntries(searchParams)
  const { data, error, refetch, isFetching, isPlaceholderData } = useRequests({ ...filters, page })
  const isFiltered = ['search', 'status', 'category', 'priority'].some((name) => filters[name])

  // Leaves out empty values, and starts again at page 1 unless a page is given.
  const show = (params: Record<string, string>) =>
    setSearchParams(Object.entries(params).filter(([, value]) => value !== ''))

  const results = () => {
    if (error) {
      return (
        <div className="space-y-4">
          <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
          {isFiltered && <ClearFilters onClick={() => show({})} />}
        </div>
      )
    }
    if (!data) return <Loading />
    if (data.items.length === 0) {
      return (
        <div className="space-y-4 rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          {data.totalItems > 0 ? (
            <>
              <p>There is nothing on this page.</p>
              <Button variant="secondary" onClick={() => show(filters)}>
                Go to the first page
              </Button>
            </>
          ) : isFiltered ? (
            <>
              <p>No requests match these filters.</p>
              <ClearFilters onClick={() => show({})} />
            </>
          ) : (
            <p>There are no requests yet.</p>
          )}
        </div>
      )
    }
    return (
      <div aria-busy={isPlaceholderData} className={`space-y-4 ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <RequestTable requests={data.items} />
        <Pagination {...data} onChange={(next) => show({ ...filters, page: String(next) })} />
      </div>
    )
  }

  return (
    <Page
      title={user?.role === 'ADMIN' ? 'All requests' : 'My requests'}
      actions={<ButtonLink to="/requests/new">New request</ButtonLink>}
    >
      <div className="space-y-6">
        <RequestFilters filters={filters} onChange={show} />
        {results()}
      </div>
    </Page>
  )
}

function ClearFilters({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      Clear filters
    </Button>
  )
}
