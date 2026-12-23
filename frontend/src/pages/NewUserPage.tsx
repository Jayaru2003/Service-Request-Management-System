import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { ApiError } from '../api/client'
import { newUserSchema } from '../auth/validation'
import { Alert } from '../components/Alert'
import { Button, ButtonLink } from '../components/Button'
import { focusContent } from '../components/focus'
import { showServerError } from '../components/formErrors'
import { SelectField, TextField } from '../components/fields'
import { Page } from '../components/Page'
import { createTemporaryPassword } from '../users/temporaryPassword'
import { ROLES, useCreateUser, type NewAccount } from '../users/users'

export function NewUserPage() {
  // Kept only on this screen, because the password cannot be shown again later.
  const [created, setCreated] = useState<NewAccount>()

  return (
    <Page title="Create user">
      <div className="max-w-md">
        {created ? (
          <LoginDetails account={created} onCreateAnother={() => {
              focusContent()
              setCreated(undefined)
            }} />
        ) : (
          <NewUserForm onCreated={setCreated} />
        )}
      </div>
    </Page>
  )
}

function NewUserForm({ onCreated }: { onCreated: (account: NewAccount) => void }) {
  const create = useCreateUser()
  const { register, handleSubmit, setError, setValue, formState } = useForm<NewAccount>({
    resolver: zodResolver(newUserSchema),
    defaultValues: { name: '', email: '', role: 'USER', password: '' },
  })
  const { errors } = formState

  const submit = handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => {
        focusContent()
        onCreated(values)
      },
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
          setError('email', { message: error.message }, { shouldFocus: true })
        } else {
          showServerError(error, values, setError)
        }
      },
    }),
  )

  return (
    <form onSubmit={submit} noValidate autoComplete="off" className="space-y-5 rounded-2xl border border-slate-200 bg-surface p-6">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <TextField label="Name" error={errors.name?.message} {...register('name')} />
      <TextField label="Email" type="email" error={errors.email?.message} {...register('email')} />
      <SelectField label="Role" options={ROLES} error={errors.role?.message} {...register('role')} />
      <TextField
        label="Temporary password"
        hint="At least 8 characters. The user must change it when they first log in."
        spellCheck={false}
        error={errors.password?.message}
        {...register('password')}
      />
      <Button
        variant="secondary"
        onClick={() => setValue('password', createTemporaryPassword(), { shouldValidate: true })}
      >
        Generate password
      </Button>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Creating user…' : 'Create user'}
        </Button>
        <ButtonLink variant="secondary" to="/admin/users">
          Cancel
        </ButtonLink>
      </div>
    </form>
  )
}

function LoginDetails({ account, onCreateAnother }: { account: NewAccount; onCreateAnother: () => void }) {
  return (
    <div className="space-y-4">
      <Alert kind="success">{account.name}’s account is ready.</Alert>
      <p>Give these details to {account.name} privately. The password is not shown again.</p>
      <dl className="space-y-3 rounded-2xl border border-slate-200 bg-surface p-4">
        <div>
          <dt className="text-sm">Email</dt>
          <dd className="font-medium break-words text-heading">{account.email}</dd>
        </div>
        <div>
          <dt className="text-sm">Temporary password</dt>
          <dd className="font-mono break-words text-heading">{account.password}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3">
        <ButtonLink to="/admin/users">Back to users</ButtonLink>
        <Button variant="secondary" onClick={onCreateAnother}>
          Create another user
        </Button>
      </div>
    </div>
  )
}
