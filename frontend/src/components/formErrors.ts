import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '../api/client'

/** Shows a failed submit in the form: next to the fields the server named, or above the form. */
export function showServerError<T extends FieldValues>(error: Error, values: T, setError: UseFormSetError<T>) {
  const fieldErrors = error instanceof ApiError ? Object.entries(error.fieldErrors) : []
  const known = fieldErrors.filter(([field]) => field in values)
  known.forEach(([field, message], index) =>
    setError(field as Path<T>, { message }, { shouldFocus: index === 0 }),
  )
  if (known.length === 0) setError('root', { message: error.message })
}
