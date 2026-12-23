import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, type PageOf } from '../api/client'
import { refreshUser, type User } from '../auth/useAuth'

export const ROLES = {
  USER: 'User',
  ADMIN: 'Admin',
}

export type Account = User & { active: boolean; createdAt: string; updatedAt: string }
export type AccountChange = { role?: User['role']; active?: boolean }

const USERS_KEY = ['users']

/** Takes the query parameters of GET /api/users. The backend validates them. */
export function useUsers(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString()
  return useQuery({
    queryKey: [...USERS_KEY, query],
    queryFn: () => apiFetch<PageOf<Account>>(`/users?${query}`),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateUser() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, change }: { id: number; change: AccountChange }) =>
      apiFetch<Account>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(change) }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: USERS_KEY })
      // Admins can change their own account.
      refreshUser(client)
    },
  })
}
