import { useState } from 'react'
import { CategoryForm } from '../categories/CategoryForm'
import { CategoryList } from '../categories/CategoryList'
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
  type Category,
  type CategoryChange,
} from '../categories/categories'
import { Alert } from '../components/Alert'
import { LoadError, Loading } from '../components/LoadState'
import { Page } from '../components/Page'

export function CategoriesPage() {
  const { data, error, refetch, isFetching } = useCategories()
  const create = useCreateCategory()
  const update = useUpdateCategory()
  const [result, setResult] = useState<{ kind: 'success' | 'error'; text: string }>()

  return (
    <Page title="Categories">
      <div className="space-y-6">
        <p className="max-w-2xl">
          People choose one of the active categories for each request. A new name also applies to old requests.
        </p>
        <div className="rounded-2xl border border-slate-200 bg-surface p-6">
          <CategoryForm
            label="New category"
            submitLabel="Add category"
            isSaving={create.isPending}
            onSubmit={(name, { onSuccess, onError }) => {
              setResult(undefined)
              create.mutate(name, {
                onSuccess: () => {
                  setResult({ kind: 'success', text: `${name} was added.` })
                  onSuccess()
                },
                onError,
              })
            }}
          />
        </div>
        {result && <Alert kind={result.kind}>{result.text}</Alert>}
        {data ? (
          <CategoryList
            categories={data}
            disabled={update.isPending}
            onChange={(category, change, options) => {
              setResult(undefined)
              update.mutate(
                { code: category.code, change },
                {
                  onSuccess: () => {
                    setResult({ kind: 'success', text: describe(category, change) })
                    options?.onSuccess?.()
                  },
                  onError:
                    options?.onError ??
                    ((failure) =>
                      setResult({ kind: 'error', text: `${category.name} was not changed. ${failure.message}` })),
                },
              )
            }}
          />
        ) : error ? (
          <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
        ) : (
          <Loading />
        )}
      </div>
    </Page>
  )
}

function describe({ name }: Category, change: CategoryChange): string {
  if (change.name) return `${name} is now called ${change.name}.`
  return change.active ? `${name} can be chosen again.` : `${name} was deactivated.`
}
