import { Link } from 'react-router'
import { Page } from '../components/Page'

export function NotFoundPage() {
  return (
    <Page title="Page not found">
      <p>The address may be wrong, or the page may have moved.</p>
      <Link to="/" className="mt-4 inline-block font-medium text-indigo-700 underline">
        Go to your dashboard
      </Link>
    </Page>
  )
}
