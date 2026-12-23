import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useSendResetLink } from '../auth/useAuth'
import { forgotPasswordSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { TextField } from '../components/fields'
import { TextLink } from '../components/TextLink'

export function ForgotPasswordPage() {
  const send = useSendResetLink()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })
  const { errors } = formState

  const submit = handleSubmit((values) =>
    send.mutate(values.email, { onError: (error) => showServerError(error, values, setError) }),
  )

  return (
    <AuthLayout title="Forgot your password?" subtitle="We will email you a link to choose a new one.">
      <form onSubmit={submit} noValidate className="space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        {/* Says "if", because the server does not tell which emails have an account. */}
        {send.isSuccess && (
          <Alert kind="success">
            If {send.variables} has an account, a link is on its way. It works for 30 minutes. Check your spam folder
            too.
          </Alert>
        )}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Button type="submit" className="w-full" disabled={send.isPending}>
          {send.isPending ? 'Sending…' : 'Send link'}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        <TextLink to="/login">Back to log in</TextLink>
      </p>
    </AuthLayout>
  )
}
