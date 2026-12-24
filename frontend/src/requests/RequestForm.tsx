import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { useCategories, type Category } from '../categories/categories'
import { Alert } from '../components/Alert'
import { Button, ButtonLink } from '../components/Button'
import { SelectField, TextAreaField, TextField } from '../components/fields'
import { showServerError } from '../components/formErrors'
import { LoadError, Loading } from '../components/LoadState'
import { PRIORITIES, type Priority, type RequestDetails } from './requests'

// The same rules and messages as the backend.
const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(150, 'Title must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(4000, 'Description must be at most 4000 characters'),
  category: z.string('Category is required').min(1, 'Category is required'),
  priority: z.enum(Object.keys(PRIORITIES) as Priority[], 'Priority is required'),
})

type RequestFormProps = {
  initial?: RequestDetails
  submitLabel: string
  cancelTo: string
  isSaving: boolean
  /** More fields, shown above the buttons. */
  children?: ReactNode
  onSubmit: (details: RequestDetails, options: { onError: (error: Error) => void }) => void
}

/** Used for both creating and editing. Waits for the categories, so the chosen one is there from the start. */
export function RequestForm(props: RequestFormProps) {
  const { data, error, refetch, isFetching } = useCategories()
  if (data) return <LoadedForm {...props} categories={data} onCategoryUnavailable={() => void refetch()} />
  if (error) return <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
  return <Loading />
}

type LoadedFormProps = RequestFormProps & { categories: Category[]; onCategoryUnavailable: () => void }

function LoadedForm({
  initial,
  submitLabel,
  cancelTo,
  isSaving,
  children,
  onSubmit,
  categories,
  onCategoryUnavailable,
}: LoadedFormProps) {
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: initial ?? { title: '', description: '', priority: 'MEDIUM' },
  })
  const { errors } = formState
  // A request can keep a category that was deactivated later.
  const choices = categories.filter(({ code, active }) => active || code === initial?.category)

  return (
    <form
      noValidate
      onSubmit={handleSubmit((details) =>
        onSubmit(details, {
          onError: (error) => {
            if (error instanceof ApiError && error.code === 'CATEGORY_UNAVAILABLE') {
              onCategoryUnavailable()
              setError('category', { message: error.message }, { shouldFocus: true })
            } else {
              showServerError(error, details, setError)
            }
          },
        }),
      )}
      className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-surface p-6"
    >
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <TextField label="Title" error={errors.title?.message} {...register('title')} />
      <TextAreaField
        label="Description"
        rows={6}
        hint="What happened, and what do you need?"
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Category"
          emptyLabel="Choose a category"
          options={Object.fromEntries(choices.map(({ code, name }) => [code, name]))}
          error={errors.category?.message}
          {...register('category')}
        />
        <SelectField
          label="Priority"
          options={PRIORITIES}
          error={errors.priority?.message}
          {...register('priority')}
        />
      </div>
      {children}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Saving…' : submitLabel}
        </Button>
        <ButtonLink variant="secondary" to={cancelTo}>
          Go back
        </ButtonLink>
      </div>
    </form>
  )
}
