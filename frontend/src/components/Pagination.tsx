import { Button } from './Button'

type PaginationProps = { page: number; totalPages: number; totalItems: number; onChange: (page: number) => void }

export function Pagination({ page, totalPages, totalItems, onChange }: PaginationProps) {
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p role="status">
        Page {page} of {totalPages} ({totalItems} in total)
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
