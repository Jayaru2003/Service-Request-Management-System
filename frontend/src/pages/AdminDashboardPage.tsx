import { Page } from '../components/Page'
import { RequestOverview } from '../requests/RequestOverview'

export function AdminDashboardPage() {
  return (
    <Page title="Admin dashboard">
      <RequestOverview
        title="Waiting the longest"
        params={{ status: 'PENDING', sort: 'createdAt', order: 'asc' }}
        emptyText="Nothing is waiting. Every request has been picked up."
        showOwner
      />
    </Page>
  )
}
