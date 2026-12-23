import { Navigate } from 'react-router'
import { useCurrentUser } from '../auth/useAuth'
import { Page } from '../components/Page'

export function DashboardPage() {
  const { data: user } = useCurrentUser()
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />
  return (
    <Page title={`Welcome, ${user?.name}`}>
      <p>Your service requests will appear here.</p>
    </Page>
  )
}
