import { useState } from 'react'
import { Badge } from '../components/Badge'
import { Button } from '../components/Button'
import { ConfirmAction } from '../components/ConfirmAction'
import { focusContent } from '../components/focus'
import type { Category, CategoryChange } from './categories'
import { CategoryForm } from './CategoryForm'

type ChangeOptions = { onSuccess?: () => void; onError?: (error: Error) => void }

type CategoryListProps = {
  categories: Category[]
  disabled: boolean
  /** Without onError, the page explains the failure. */
  onChange: (category: Category, change: CategoryChange, options?: ChangeOptions) => void
}

export function CategoryList({ categories, disabled, onChange }: CategoryListProps) {
  return (
    <ul
      aria-label="Categories"
      className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-surface text-sm"
    >
      {categories.map((category) => (
        <CategoryRow key={category.code} category={category} disabled={disabled} onChange={onChange} />
      ))}
    </ul>
  )
}

function CategoryRow({ category, disabled, onChange }: Omit<CategoryListProps, 'categories'> & { category: Category }) {
  const [isRenaming, setIsRenaming] = useState(false)
  const stopRenaming = () => {
    focusContent()
    setIsRenaming(false)
  }

  return (
    <li aria-label={category.name} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-5">
      {isRenaming ? (
        <CategoryForm
          label={`New name for ${category.name}`}
          initialName={category.name}
          submitLabel="Save name"
          isSaving={disabled}
          autoFocus
          onSubmit={(name, { onError }) => onChange(category, { name }, { onSuccess: stopRenaming, onError })}
        >
          <Button variant="secondary" onClick={stopRenaming}>
            Go back
          </Button>
        </CategoryForm>
      ) : (
        <>
          <p className="min-w-0 flex-1 basis-40 text-base font-semibold break-words text-heading">{category.name}</p>
          {/* The widths keep the badges and buttons of all rows in line. */}
          <div className="sm:w-18">
            <Badge color={category.active ? 'green' : 'amber'}>{category.active ? 'Active' : 'Inactive'}</Badge>
          </div>
          <div className="flex flex-wrap gap-2 sm:min-w-54">
            <Button variant="secondary" disabled={disabled} onClick={() => setIsRenaming(true)}>
              Rename
            </Button>
            {category.active ? (
              <ConfirmAction
                label="Deactivate"
                question={`Deactivate ${category.name}? It can no longer be chosen for new requests. Requests that already have it keep it.`}
                confirmLabel="Yes, deactivate"
                isDangerous
                disabled={disabled}
                onConfirm={() => onChange(category, { active: false })}
              />
            ) : (
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => {
                  focusContent()
                  onChange(category, { active: true })
                }}
              >
                Activate
              </Button>
            )}
          </div>
        </>
      )}
    </li>
  )
}
