import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../api/client'

export type User = {
  id: number
  name: string
  email: string
  role: 'USER' | 'ADMIN'
  /** True while the password is a temporary one from an admin. */
  mustChangePassword: boolean
}

export type Credentials = { email: string; password: string }
export type PasswordChange = { currentPassword: string; newPassword: string }

const USER_KEY = ['auth', 'me']

/** The logged-in user, or null when nobody is logged in. */
export function useCurrentUser() {
  return useQuery({ queryKey: USER_KEY, queryFn: fetchCurrentUser, staleTime: 60_000 })
}

export function useLogin() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (credentials: Credentials) => post<User>('/auth/login', credentials),
    onSuccess: (user) => replaceUser(client, user),
  })
}

/** Other devices are logged out. This one stays logged in, with a new session. */
export function useChangePassword() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: PasswordChange) => post<User>('/auth/password', change),
    onSuccess: (user) => client.setQueryData(USER_KEY, user),
  })
}

export function useSendResetLink() {
  return useMutation({ mutationFn: (email: string) => post<void>('/auth/password-reset', { email }) })
}

/** Logs the account out everywhere, which may include this browser. */
export function useResetPassword() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (change: { token: string; newPassword: string }) => post<void>('/auth/password-reset/confirm', change),
    onSuccess: () => refreshUser(client),
  })
}

export function useLogout() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => forgetUser(client),
  })
}

/** Asks the server again, for example because the role may have changed. */
export function refreshUser(client: QueryClient) {
  void client.invalidateQueries({ queryKey: USER_KEY })
}

export function forgetUser(client: QueryClient) {
  return replaceUser(client, null)
}

/** Also drops everything loaded for the previous user, so the next one never sees it. */
async function replaceUser(client: QueryClient, user: User | null) {
  await client.cancelQueries()
  client.setQueryData(USER_KEY, user)
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== USER_KEY[0] })
}

async function fetchCurrentUser(): Promise<User | null> {
  try {
    return await apiFetch<User>('/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

function post<T>(path: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) })
}
