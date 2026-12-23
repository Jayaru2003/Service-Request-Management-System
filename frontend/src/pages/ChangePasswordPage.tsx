import { ChangePasswordForm } from '../auth/ChangePasswordForm'
import { Page } from '../components/Page'

export function ChangePasswordPage() {
  return (
    <Page title="Change password">
      <div className="max-w-md">
        <ChangePasswordForm />
      </div>
    </Page>
  )
}
