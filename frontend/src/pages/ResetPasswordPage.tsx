import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useLocation } from 'react-router'
import { useResetPassword } from '../auth/useAuth'
import { resetPasswordSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { PasswordField } from '../components/fields'
import { TextLink } from '../components/TextLink'

/** Opened from the link in the email. The token is behind the #, which browsers never send to a server. */
export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const resetPassword = useResetPassword()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })
  const { errors } = formState

  const submit = handleSubmit((values) =>
    resetPassword.mutate(
      { token, newPassword: values.newPassword },
      { onError: (error) => showServerError(error, values, setError) },
    ),
  )

  if (resetPassword.isSuccess) {
    return (
      <AuthLayout title="Choose a new password">
        <div className="space-y-6">
          <Alert kind="success">Your password was changed. You can log in with it now.</Alert>
          <p>
            <TextLink to="/login">Go to log in</TextLink>
          </p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password">
      {token ? (
        <form onSubmit={submit} noValidate className="space-y-5">
          {errors.root && <Alert>{errors.root.message}</Alert>}
          <PasswordField
            label="New password"
            autoComplete="new-password"
            hint="At least 8 characters"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <PasswordField
            label="Confirm new password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <Button type="submit" className="w-full" disabled={resetPassword.isPending}>
            {resetPassword.isPending ? 'Saving…' : 'Save password'}
          </Button>
        </form>
      ) : (
        <Alert>This link is incomplete. Copy the whole link from the email, or ask for a new one.</Alert>
      )}
      <p className="mt-6 text-sm">
        <TextLink to="/forgot-password">Ask for a new link</TextLink>
      </p>
    </AuthLayout>
  )
}
