import { Page } from '../components/Page'
import { RequestCharts } from '../requests/RequestCharts'
import { RequestOverview } from '../requests/RequestOverview'
import { Workload } from '../requests/Workload'

export function AdminDashboardPage() {
  return (
    <Page hero="admin" title="Admin dashboard" intro={<Workload />}>
      <RequestOverview
        title="Waiting the longest"
        params={{ status: 'PENDING', sort: 'createdAt', order: 'asc' }}
        emptyText="Nothing is waiting. Every request has been picked up."
        showOwner
      />
      <RequestCharts />
    </Page>
  )
}
