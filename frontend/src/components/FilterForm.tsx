import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import { Button } from './Button'
import { TextField } from './fields'

type FilterFormProps = {
  searchLabel: string
  search?: string
  /** Receives every named field in the form. */
  onSubmit: (values: Record<string, string>) => void
  /** The dropdowns. Give each one onChange={submitOnChange}. */
  children: ReactNode
}

/** Dropdowns apply at once. The search text applies with the button or the Enter key. */
export function FilterForm({ searchLabel, search = '', onSubmit, children }: FilterFormProps) {
  const input = useRef<HTMLInputElement>(null)

  // Follows the address bar, for example after the browser's Back button.
  useEffect(() => {
    if (input.current) input.current.value = search
  }, [search])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const entries = [...new FormData(event.currentTarget)]
    onSubmit(Object.fromEntries(entries.map(([name, value]) => [name, String(value).trim()])))
  }

  return (
    <form role="search" onSubmit={submit} className="grid grid-cols-2 gap-4 rounded-2xl bg-brand-50 p-4 sm:p-5 lg:grid-cols-4">
      <div className="col-span-2 flex items-end gap-2 lg:col-span-4">
        <div className="min-w-0 flex-1">
          <TextField label={searchLabel} type="search" name="search" maxLength={100} ref={input} />
        </div>
        <Button type="submit">
          Search
        </Button>
      </div>
      {children}
    </form>
  )
}
