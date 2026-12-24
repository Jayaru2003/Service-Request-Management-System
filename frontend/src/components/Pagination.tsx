import { Button } from './Button'
import { focusContent } from './focus'

type PaginationProps = { page: number; totalPages: number; totalItems: number; onChange: (page: number) => void }

export function Pagination({ page, totalPages, totalItems, onChange }: PaginationProps) {
  const open = (next: number) => {
    focusContent() // The new page is read from its top
    onChange(next)
  }
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p role="status">
        Page {page} of {totalPages} ({totalItems} in total)
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => open(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => open(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  )
}
