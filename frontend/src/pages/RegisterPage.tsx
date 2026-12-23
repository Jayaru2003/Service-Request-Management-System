import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { useRegister } from '../auth/useAuth'
import { registerSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { showServerError } from '../components/formErrors'
import { TextField } from '../components/TextField'

export function RegisterPage() {
  const navigate = useNavigate()
  const registration = useRegister()
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })
  const { errors } = formState

  const submit = handleSubmit((values) => {
    const { name, email, password } = values
    registration.mutate(
      { name, email, password },
      {
        onSuccess: (user) => navigate('/login', { state: { registeredEmail: user.email } }),
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
            setError('email', { message: error.message }, { shouldFocus: true })
          } else {
            showServerError(error, values, setError)
          }
        },
      },
    )
  })

  return (
    <AuthLayout title="Create an account">
      <form onSubmit={submit} noValidate className="space-y-4">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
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
          autoComplete="new-password"
          hint="At least 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" className="w-full" disabled={registration.isPending}>
          {registration.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-700 underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
