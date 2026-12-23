import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { PageOf } from '../api/client'
import { Button } from './Button'
import { LoadError, Loading } from './LoadState'
import { Pagination } from './Pagination'

type PagedListProps<T> = {
  query: UseQueryResult<PageOf<T>>
  /** What the list contains, in the plural, such as "requests". */
  noun: string
  isFiltered: boolean
  onClearFilters: () => void
  onPageChange: (page: number) => void
  children: (items: T[]) => ReactNode
}

/** Handles everything around a list: loading, errors, nothing found and pages. */
export function PagedList<T>({ query, noun, isFiltered, onClearFilters, onPageChange, children }: PagedListProps<T>) {
  const { data, error, refetch, isFetching, isPlaceholderData } = query
  const clearFilters = isFiltered && (
    <Button variant="secondary" onClick={onClearFilters}>
      Clear filters
    </Button>
  )

  if (error) {
    return (
      <div className="space-y-4">
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
        {clearFilters}
      </div>
    )
  }
  if (!data) return <Loading />
  if (data.items.length === 0) {
    return (
      <div className="space-y-4 rounded-2xl border-2 border-dashed border-brand-300 bg-surface p-10 text-center">
        {data.totalItems > 0 ? (
          <>
            <p>There is nothing on this page.</p>
            <Button variant="secondary" onClick={() => onPageChange(1)}>
              Go to the first page
            </Button>
          </>
        ) : (
          <>
            <p>{isFiltered ? `No ${noun} match these filters.` : `There are no ${noun} yet.`}</p>
            {clearFilters}
          </>
        )}
      </div>
    )
  }
  return (
    <div aria-busy={isPlaceholderData} className={`space-y-4 ${isPlaceholderData ? 'opacity-60' : ''}`}>
      {children(data.items)}
      <Pagination {...data} onChange={onPageChange} />
    </div>
  )
}
