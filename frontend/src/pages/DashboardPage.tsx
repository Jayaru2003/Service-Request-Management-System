import { Navigate } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { ButtonLink } from '../components/Button'
import { Icon } from '../components/Icon'
import { Page } from '../components/Page'
import { RequestOverview } from '../requests/RequestOverview'

export function DashboardPage() {
  const { data: user } = useCurrentUser()
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  return (
    <Page
      hero="user"
      title={`Welcome, ${user?.name}`}
      intro={<p className="max-w-md text-lg text-balance">Need a hand? Send a request, then follow its progress here.</p>}
      actions={
        <ButtonLink to="/requests/new">
          <Icon name="plus" />
          New request
        </ButtonLink>
      }
    >
      <RequestOverview
        title="Latest requests"
        params={{}}
        emptyText="You have no requests yet. Create one when you need help."
      />
    </Page>
  )
}
