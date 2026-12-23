import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useLogin } from '../auth/useAuth'
import { loginSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { TextField } from '../components/fields'

export function LoginPage() {
  const login = useLogin()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors } = formState

  // GuestOnly leaves this page once the user is logged in.
  const submit = handleSubmit((values) =>
    login.mutate(values, { onError: (error) => showServerError(error, values, setError) }),
  )

  return (
    <AuthLayout title="Log in">
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        No account, or forgot your password? Ask your administrator.
      </p>
    </AuthLayout>
  )
}
