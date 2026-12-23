import { useSearchParams } from 'react-router'

/** Keeps the filters and page in the address bar, so Back, reload and shared links keep them. */
export function useListParams(filterNames: string[]) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { page = '1', ...filters } = Object.fromEntries(searchParams)

  // Leaves out empty values.
  const show = (params: Record<string, string>) =>
    setSearchParams(Object.entries(params).filter(([, value]) => value !== ''))

  return {
    params: { ...filters, page },
    filters,
    isFiltered: filterNames.some((name) => filters[name]),
    /** Starts again at the first page. */
    setFilters: show,
    setPage: (next: number) => show({ ...filters, page: String(next) }),
  }
}
