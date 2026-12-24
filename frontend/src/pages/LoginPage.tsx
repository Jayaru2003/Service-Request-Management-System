import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useLogin } from '../auth/useAuth'
import { loginSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { PasswordField, TextField } from '../components/fields'
import { TextLink } from '../components/TextLink'

export function LoginPage() {
  const login = useLogin()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors } = formState

  // GuestOnly opens the next page once the user is known.
  const submit = handleSubmit((values) =>
    login.mutate(values, { onError: (error) => showServerError(error, values, setError) }),
  )

  return (
    <AuthLayout title="Log in" subtitle="Enter your details to open your workspace.">
      <form onSubmit={submit} noValidate className="space-y-5">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        <TextLink to="/forgot-password">Forgot your password?</TextLink>
      </p>
      <p className="mt-2 text-sm text-slate-600">
        No account? Ask your administrator.
      </p>
    </AuthLayout>
  )
}
