import { ChangePasswordForm } from '../auth/ChangePasswordForm'
import { useLogout } from '../auth/useAuth'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'

/** Shown instead of every other page while the user still has a temporary password. */
export function FirstPasswordPage() {
  const logout = useLogout()
  return (
    <AuthLayout title="Choose your password">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          You logged in with a temporary password. Choose your own to continue.
        </p>
        <ChangePasswordForm currentLabel="Temporary password" />
        {logout.isError && <Alert>You are still logged in. {logout.error.message}</Alert>}
        <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending ? 'Logging out…' : 'Log out'}
        </Button>
      </div>
    </AuthLayout>
  )
}
