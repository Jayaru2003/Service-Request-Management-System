import { Navigate } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { ButtonLink } from '../components/Button'
import { Page } from '../components/Page'
import { RequestOverview } from '../requests/RequestOverview'

export function DashboardPage() {
  const { data: user } = useCurrentUser()
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  return (
    <Page title={`Welcome, ${user?.name}`} actions={<ButtonLink to="/requests/new">New request</ButtonLink>}>
      <RequestOverview
        title="Latest requests"
        params={{}}
        emptyText="You have no requests yet. Create one when you need help."
      />
    </Page>
  )
}
