import { ChangePasswordForm } from '../auth/ChangePasswordForm'
import { Page } from '../components/Page'

export function ChangePasswordPage() {
  return (
    <Page title="Change password">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-surface p-6">
        <ChangePasswordForm />
      </div>
    </Page>
  )
}
