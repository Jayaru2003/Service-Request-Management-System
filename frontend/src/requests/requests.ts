import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch, type PageOf } from '../api/client'

// The keys are the values used by the API, and the texts are what people read.

export const STATUSES = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CANCELLED: 'Cancelled',
}

export const CATEGORIES = {
  TECHNICAL: 'Technical',
  BILLING: 'Billing',
  ACCOUNT: 'Account',
  OTHER: 'Other',
}

export const PRIORITIES = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
}

export type Status = keyof typeof STATUSES
export type Category = keyof typeof CATEGORIES
export type Priority = keyof typeof PRIORITIES

export type RequestDetails = {
  title: string
  description: string
  category: Category
  priority: Priority
}

export type ServiceRequest = RequestDetails & {
  id: number
  status: Status
  owner: { id: number; name: string; email: string }
  /** Counts the owner's edits. */
  revision: number
  createdAt: string
  updatedAt: string
}

/** One step in a request's history. */
export type StatusChange = {
  id: number
  from: Status
  to: Status
  changedBy: string
  changedAt: string
  /** The optional note left when resolving or cancelling. */
  message: string | null
}

/** One changed field or file in a request's history. */
export type RequestEdit = {
  id: number
  field: 'TITLE' | 'DESCRIPTION' | 'CATEGORY' | 'PRIORITY' | 'FILE'
  /** Null for a file that was added. */
  from: string | null
  /** Null for a file that was removed. */
  to: string | null
  changedBy: string
  changedAt: string
}

export type Comment = { id: number; author: string; text: string; createdAt: string }

/** Counts for the admin charts. Weeks and months are the date of their first day. */
export type RequestStatistics = {
  openByCategory: { category: Category; count: number }[]
  createdByDay: { date: string; count: number }[]
  createdByWeek: { weekStart: string; count: number }[]
  createdByMonth: { monthStart: string; count: number }[]
}

/** What the details page reports about the last action, passed through the router. */
export type RequestPageState = { notice?: string; problem?: string }

export const REQUESTS_KEY = ['requests']

/** Takes the query parameters of GET /api/requests. The backend validates them. */
export function useRequests(params: Record<string, string>) {
  const query = new URLSearchParams(params).toString()
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'list', query],
    queryFn: () => apiFetch<PageOf<ServiceRequest>>(`/requests?${query}`),
    placeholderData: keepPreviousData, // Keeps the table in place while the next page loads
  })
}

/** How many requests have this status. The page itself is not needed, only its total. */
export function useStatusCount(status: Status) {
  return useRequests({ status, limit: '1' })
}

export function useRequest(id: string) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'detail', id],
    queryFn: () => apiFetch<ServiceRequest>(requestPath(id)),
  })
}

/** The status changes of a request, oldest first. */
export function useHistory(id: string) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'history', id],
    queryFn: () => apiFetch<StatusChange[]>(`${requestPath(id)}/history`),
  })
}

/** What the owner changed, oldest first. */
export function useEdits(id: string) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'edits', id],
    queryFn: () => apiFetch<RequestEdit[]>(`${requestPath(id)}/edits`),
  })
}

/** The conversation about a request, oldest first. */
export function useComments(id: string) {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'comments', id],
    queryFn: () => apiFetch<Comment[]>(`${requestPath(id)}/comments`),
  })
}

export function useAddComment(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (text: string) =>
      apiFetch<Comment>(`${requestPath(id)}/comments`, { method: 'POST', body: JSON.stringify({ text }) }),
    onSettled: () => client.invalidateQueries({ queryKey: [...REQUESTS_KEY, 'comments', id] }),
  })
}

/** Admins only. */
export function useRequestStatistics() {
  return useQuery({
    queryKey: [...REQUESTS_KEY, 'statistics'],
    queryFn: () => apiFetch<RequestStatistics>('/requests/statistics'),
  })
}

export function useCreateRequest() {
  return useRequestMutation((details: RequestDetails) =>
    apiFetch('/requests', { method: 'POST', body: JSON.stringify(details) }),
  )
}

export function useEditRequest(id: string) {
  return useRequestMutation((details: RequestDetails & { revision: number }) =>
    apiFetch(requestPath(id), { method: 'PUT', body: JSON.stringify(details) }),
  )
}

/** Takes an optional message, which is empty when there is nothing to say. */
export function useCancelRequest(id: string) {
  return useRequestMutation((message: string) =>
    apiFetch(requestPath(id), { method: 'DELETE', body: message ? JSON.stringify({ message }) : undefined }),
  )
}

/** Admins only. Owners cancel with useCancelRequest. */
export function useChangeStatus(id: string) {
  return useRequestMutation(({ status, message }: { status: Status; message?: string }) =>
    apiFetch(`${requestPath(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, message: message || undefined }),
    }),
  )
}

/** Reloads after failures too, because a rejected change usually means the request has moved on. */
function useRequestMutation<Input>(mutationFn: (input: Input) => Promise<ServiceRequest>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (request) => client.setQueryData([...REQUESTS_KEY, 'detail', String(request.id)], request),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: REQUESTS_KEY })
    },
  })
}

export function requestPath(id: string) {
  return `/requests/${encodeURIComponent(id)}`
}
