import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import { createQueryClient } from '../queryClient'

export const alice = { id: 1, name: 'Alice', email: 'alice@example.com', role: 'USER', mustChangePassword: false }
export const admin = { id: 2, name: 'Root', email: 'admin@example.com', role: 'ADMIN', mustChangePassword: false }

/** What the database starts with. */
export const categories = [
  { code: 'ACCOUNT', name: 'Account', active: true },
  { code: 'BILLING', name: 'Billing', active: true },
  { code: 'OTHER', name: 'Other', active: true },
  { code: 'TECHNICAL', name: 'Technical', active: true },
]

type Reply = { status?: number; body?: unknown }

/** Answers each "METHOD /path" with a fixed reply. A reply without a query string answers any query. Nobody is logged in unless a test says so. */
export function stubApi(replies: Record<string, Reply>) {
  const all: Record<string, Reply> = {
    'GET /api/auth/me': { status: 401, body: { code: 'UNAUTHENTICATED' } },
    'GET /api/requests': { body: { items: [], page: 1, limit: 10, totalItems: 0, totalPages: 0 } },
    'GET /api/categories': { body: categories },
    'GET /api/requests/7/history': { body: [] },
    'GET /api/requests/7/attachments': { body: [] },
    'GET /api/requests/7/edits': { body: [] },
    'GET /api/requests/7/comments': { body: [] },
    'GET /api/requests/statistics': { body: { openByCategory: [], createdByDay: [], createdByWeek: [], createdByMonth: [] } },
    ...replies,
  }
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const { status = 200, body } = all[`${init.method ?? 'GET'} ${url}`] ?? all[`${init.method ?? 'GET'} ${url.split('?')[0]}`]
    return status === 204 ? new Response(null, { status }) : Response.json(body, { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  const bodiesSentTo = (url: string) =>
    fetchMock.mock.calls
      .filter(([called, init]) => called === url && init?.body)
      .map(([, init]) => JSON.parse(init?.body as string))
  return {
    set: (key: string, reply: Reply) => (all[key] = reply),
    calls: () => fetchMock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`),
    urls: () => fetchMock.mock.calls.map(([url]) => url),
    bodySentTo: (url: string) => bodiesSentTo(url)[0],
    lastBodySentTo: (url: string) => bodiesSentTo(url).at(-1),
  }
}

export function open(path: string) {
  const client = createQueryClient()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { client, user: userEvent.setup() }
}

export const heading = (name: string | RegExp) => screen.findByRole('heading', { name })
