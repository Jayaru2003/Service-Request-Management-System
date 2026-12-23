import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ApiError } from '../api/client'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { TextField } from '../components/fields'
import { useChangePassword } from './useAuth'
import { changePasswordSchema } from './validation'

/** The field each refusal is about. */
const ERROR_FIELDS: Record<string, 'currentPassword' | 'newPassword'> = {
  INCORRECT_PASSWORD: 'currentPassword',
  PASSWORD_UNCHANGED: 'newPassword',
}

export function ChangePasswordForm({ currentLabel = 'Current password' }: { currentLabel?: string }) {
  const change = useChangePassword()
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const { errors } = formState

  const submit = handleSubmit((values) => {
    const { currentPassword, newPassword } = values
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => reset(),
        onError: (error) => {
          const field = error instanceof ApiError ? ERROR_FIELDS[error.code] : undefined
          if (field) setError(field, { message: error.message }, { shouldFocus: true })
          else showServerError(error, values, setError)
        },
      },
    )
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      {change.isSuccess && (
        <Alert kind="success">Your password was changed. Other devices have been logged out.</Alert>
      )}
      <TextField
        label={currentLabel}
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <TextField
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <Button type="submit" disabled={change.isPending}>
        {change.isPending ? 'Saving…' : 'Change password'}
      </Button>
    </form>
  )
}
