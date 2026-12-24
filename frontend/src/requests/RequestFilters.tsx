import { useCategories, useCategoryName } from '../categories/categories'
import { SelectField } from '../components/fields'
import { FilterForm } from '../components/FilterForm'
import { submitOnChange } from '../components/submitOnChange'
import { PRIORITIES, STATUSES } from './requests'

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

export function RequestFilters({ filters, onChange }: RequestFiltersProps) {
  const { data: categories = [] } = useCategories()
  const categoryName = useCategoryName()
  // Includes inactive ones, because old requests still have them.
  const categoryOptions = Object.fromEntries(
    categories.map(({ code, name, active }) => [code, active ? name : `${name} (inactive)`]),
  )
  // Keeps the filter while the names load. Otherwise changing another filter would drop it.
  if (filters.category) categoryOptions[filters.category] ??= categoryName(filters.category)

  return (
    <FilterForm
      searchLabel="Search title or description"
      search={filters.search}
      onSubmit={({ sorting, ...values }) => {
        const [sort, order] = sorting.split(':')
        onChange({ ...values, sort, order })
      }}
    >
      <SelectField
        label="Status"
        name="status"
        emptyLabel="Any status"
        options={STATUSES}
        value={filters.status ?? ''}
        onChange={submitOnChange}
      />
      <SelectField
        label="Category"
        name="category"
        emptyLabel="Any category"
        options={categoryOptions}
        value={filters.category ?? ''}
        onChange={submitOnChange}
      />
      <SelectField
        label="Priority"
        name="priority"
        emptyLabel="Any priority"
        options={PRIORITIES}
        value={filters.priority ?? ''}
        onChange={submitOnChange}
      />
      <SelectField
        label="Sort by"
        name="sorting"
        options={SORTS}
        value={`${filters.sort ?? 'createdAt'}:${filters.order ?? 'desc'}`}
        onChange={submitOnChange}
      />
    </FilterForm>
  )
}
