import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../api/client'
import { REQUESTS_KEY } from '../requests/requests'

export type Category = {
  /** Never changes, so requests refer to it. */
  code: string
  name: string
  /** Inactive categories stay on old requests, but cannot be chosen any more. */
  active: boolean
}
export type CategoryChange = { name?: string; active?: boolean }

export const CATEGORIES_KEY = ['categories']

/** Every category, sorted by name. */
export function useCategories() {
  return useQuery({ queryKey: CATEGORIES_KEY, queryFn: () => apiFetch<Category[]>('/categories') })
}

/** Turns a code into a name. Falls back to the code if the names cannot be loaded. */
export function useCategoryName(): (code: string) => string {
  const { data, error } = useCategories()
  return (code) => data?.find((category) => category.code === code)?.name ?? (data || error ? code : '…')
}

export function useCreateCategory() {
  return useCategoryMutation((name: string) =>
    apiFetch<Category>('/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  )
}

export function useUpdateCategory() {
  return useCategoryMutation(({ code, change }: { code: string; change: CategoryChange }) =>
    apiFetch<Category>(`/categories/${encodeURIComponent(code)}`, { method: 'PATCH', body: JSON.stringify(change) }),
  )
}

function useCategoryMutation<Input>(mutationFn: (input: Input) => Promise<Category>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => {
      void client.invalidateQueries({ queryKey: CATEGORIES_KEY })
      // The dashboard chart lists the categories too.
      void client.invalidateQueries({ queryKey: [...REQUESTS_KEY, 'statistics'] })
    },
  })
}
