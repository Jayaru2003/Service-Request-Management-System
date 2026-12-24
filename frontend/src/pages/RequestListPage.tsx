import { useCurrentUser } from '../auth/useAuth'
import { ButtonLink } from '../components/Button'
import { Icon } from '../components/Icon'
import { Page } from '../components/Page'
import { PagedList } from '../components/PagedList'
import { useListParams } from '../components/useListParams'
import { RequestFilters } from '../requests/RequestFilters'
import { useRequests } from '../requests/requests'
import { RequestTable } from '../requests/RequestTable'

/** The backend returns every request to admins, and only their own to users. */
export function RequestListPage() {
  const { data: user } = useCurrentUser()
  const isAdmin = user?.role === 'ADMIN'
  const { params, filters, isFiltered, setFilters, setPage } = useListParams([
    'search',
    'status',
    'category',
    'priority',
  ])
  const requests = useRequests(params)

  return (
    <Page
      title={isAdmin ? 'All requests' : 'My requests'}
      actions={
        isAdmin ? (
          <ButtonLink
            variant="secondary"
            to={`/api/requests/export?${new URLSearchParams(filters)}`}
            reloadDocument // A file from the backend, not a page of this app
            download
          >
            Download CSV
          </ButtonLink>
        ) : (
          <ButtonLink to="/requests/new">
            <Icon name="plus" />
            New request
          </ButtonLink>
        )
      }
    >
      <div className="space-y-6">
        <RequestFilters filters={filters} onChange={setFilters} />
        <PagedList
          query={requests}
          noun="requests"
          isFiltered={isFiltered}
          onClearFilters={() => setFilters({})}
          onPageChange={setPage}
        >
          {(items) => <RequestTable requests={items} showOwner={isAdmin} />}
        </PagedList>
      </div>
    </Page>
  )
}
