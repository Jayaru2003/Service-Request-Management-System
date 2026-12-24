import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { Alert } from '../components/Alert'
import { Button } from '../components/Button'
import { TextField } from '../components/fields'
import { showServerError } from '../components/formErrors'

// The same rules and messages as the backend.
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40, 'Name must be at most 40 characters'),
})

type CategoryFormProps = {
  label: string
  initialName?: string
  submitLabel: string
  isSaving: boolean
  autoFocus?: boolean
  /** More buttons. */
  children?: ReactNode
  onSubmit: (name: string, options: { onError: (error: Error) => void; onSuccess: () => void }) => void
}

/** Used for both adding and renaming. */
export function CategoryForm({
  label,
  initialName = '',
  submitLabel,
  isSaving,
  autoFocus,
  children,
  onSubmit,
}: CategoryFormProps) {
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: initialName },
  })
  const { errors } = formState

  const submit = handleSubmit((values) =>
    onSubmit(values.name, {
      onSuccess: () => reset(),
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'CATEGORY_NAME_TAKEN') {
          setError('name', { message: error.message }, { shouldFocus: true })
        } else {
          showServerError(error, values, setError)
        }
      },
    }),
  )

  return (
    <form onSubmit={submit} noValidate autoComplete="off" className="w-full max-w-md space-y-4">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <TextField label={label} autoFocus={autoFocus} error={errors.name?.message} {...register('name')} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : submitLabel}
        </Button>
        {children}
      </div>
    </form>
  )
}
