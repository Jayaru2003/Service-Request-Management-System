import { Link } from 'react-router'
import { Page } from '../components/Page'

export function ForbiddenPage() {
  return (
    <Page title="You do not have access to this page">
      <p>Only administrators can open it.</p>
      <Link to="/" className="mt-4 inline-block font-medium text-indigo-700 underline">
        Go to your dashboard
      </Link>
    </Page>
  )
}
