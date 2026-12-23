import { useEffect, useRef, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { SelectField, TextField } from '../components/fields'
import { CATEGORIES, PRIORITIES, STATUSES } from './requests'

const SORTS = {
  'createdAt:desc': 'Newest first',
  'createdAt:asc': 'Oldest first',
  'updatedAt:desc': 'Recently updated',
  'priority:desc': 'Highest priority',
}

type RequestFiltersProps = {
  /** The current filters, as API parameters. */
  filters: Record<string, string>
  onChange: (filters: Record<string, string>) => void
}

/** Lists apply at once. The search text applies with the button or the Enter key. */
export function RequestFilters({ filters, onChange }: RequestFiltersProps) {
  const search = useRef<HTMLInputElement>(null)

  // Follows the address bar, for example after the browser's Back button.
  useEffect(() => {
    if (search.current) search.current.value = filters.search ?? ''
  }, [filters.search])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const [sort, order] = text('sort').split(':')
    onChange({
      search: text('search'),
      status: text('status'),
      category: text('category'),
      priority: text('priority'),
      sort,
      order,
    })
  }
  const applyNow = (event: { currentTarget: HTMLSelectElement }) => event.currentTarget.form?.requestSubmit()

  return (
    <form role="search" onSubmit={submit} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <div className="flex items-end gap-2 col-span-2 lg:col-span-4">
        <div className="min-w-0 flex-1">
          <TextField label="Search title or description" type="search" name="search" maxLength={100} ref={search} />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </div>
      <SelectField
        label="Status"
        name="status"
        emptyLabel="Any status"
        options={STATUSES}
        value={filters.status ?? ''}
        onChange={applyNow}
      />
      <SelectField
        label="Category"
        name="category"
        emptyLabel="Any category"
        options={CATEGORIES}
        value={filters.category ?? ''}
        onChange={applyNow}
      />
      <SelectField
        label="Priority"
        name="priority"
        emptyLabel="Any priority"
        options={PRIORITIES}
        value={filters.priority ?? ''}
        onChange={applyNow}
      />
      <SelectField
        label="Sort by"
        name="sort"
        options={SORTS}
        value={`${filters.sort ?? 'createdAt'}:${filters.order ?? 'desc'}`}
        onChange={applyNow}
      />
    </form>
  )
}
