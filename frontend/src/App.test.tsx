import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { apiFetch } from './api/client'
import App from './App'
import { createQueryClient } from './queryClient'

const alice = { id: 1, name: 'Alice', email: 'alice@example.com', role: 'USER' }
const admin = { id: 2, name: 'Root', email: 'admin@example.com', role: 'ADMIN' }

type Reply = { status?: number; body?: unknown }

/** Answers each "METHOD /path" with a fixed reply. Nobody is logged in unless a test says so. */
function stubApi(replies: Record<string, Reply>) {
  const all: Record<string, Reply> = {
    'GET /api/auth/me': { status: 401, body: { code: 'UNAUTHENTICATED' } },
    ...replies,
  }
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const { status = 200, body } = all[`${init.method ?? 'GET'} ${url}`]
    return status === 204 ? new Response(null, { status }) : Response.json(body, { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    set: (key: string, reply: Reply) => (all[key] = reply),
    bodySentTo: (url: string) => {
      const call = fetchMock.mock.calls.find(([called]) => called === url)
      return call && JSON.parse(call[1]?.body as string)
    },
  }
}

function open(path: string) {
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

const heading = (name: string | RegExp) => screen.findByRole('heading', { name })

async function logIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Email'), 'someone@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct horse')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

test('a user logs in, sees their dashboard and logs out', async () => {
  const api = stubApi({ 'POST /api/auth/login': { body: alice }, 'POST /api/auth/logout': { status: 204 } })
  const { user } = open('/')

  await logIn(user)
  expect(await heading('Welcome, Alice')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Admin dashboard' })).not.toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/login')).toEqual({ email: 'someone@example.com', password: 'correct horse' })

  await user.click(screen.getByRole('button', { name: 'Log out' }))
  expect(await heading('Log in')).toBeInTheDocument()
})

test('an admin lands on the admin dashboard', async () => {
  stubApi({ 'POST /api/auth/login': { body: admin } })
  const { user } = open('/login')

  await logIn(user)

  expect(await heading('Admin dashboard')).toBeInTheDocument()
})

test('login returns to the page that was asked for', async () => {
  stubApi({ 'POST /api/auth/login': { body: alice } })
  const { user } = open('/somewhere')

  await logIn(user)

  expect(await heading('Page not found')).toBeInTheDocument()
})

test('a user who was sent to log in from an admin page gets their own dashboard', async () => {
  stubApi({ 'POST /api/auth/login': { body: alice } })
  const { user } = open('/admin')

  await logIn(user)

  expect(await heading('Welcome, Alice')).toBeInTheDocument()
})

test('a user cannot open an admin page', async () => {
  stubApi({ 'GET /api/auth/me': { body: alice } })
  open('/admin')

  expect(await heading('You do not have access to this page')).toBeInTheDocument()
})

test('a logged-in user is moved on from the login page', async () => {
  stubApi({ 'GET /api/auth/me': { body: alice } })
  open('/login')

  expect(await heading('Welcome, Alice')).toBeInTheDocument()
})

test('a failed login shows the reason and stays on the page', async () => {
  stubApi({
    'POST /api/auth/login': {
      status: 401,
      body: { code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' },
    },
  })
  const { user } = open('/login')

  await logIn(user)

  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
  expect(screen.getByLabelText('Email')).toHaveValue('someone@example.com')
})

test('registration reports mistakes without calling the server', async () => {
  const api = stubApi({})
  const { user } = open('/register')

  await user.type(await screen.findByLabelText('Email'), 'nope')
  await user.type(screen.getByLabelText('Password'), 'short')
  await user.type(screen.getByLabelText('Confirm password'), 'different')
  await user.click(screen.getByRole('button', { name: 'Create account' }))

  expect(await screen.findByText('Name is required')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password must be at least 8 characters')
  expect(screen.getByText('Passwords do not match')).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/register')).toBeUndefined()
})

test('a taken email is shown on the field, and a free one leads to the login page', async () => {
  const taken = { code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' }
  const api = stubApi({ 'POST /api/auth/register': { status: 409, body: taken } })
  const { user } = open('/register')

  await user.type(await screen.findByLabelText('Name'), ' Alice ')
  await user.type(screen.getByLabelText('Email'), 'alice@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct horse')
  await user.type(screen.getByLabelText('Confirm password'), 'correct horse')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText(taken.message)).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/register')).toEqual({
    name: 'Alice',
    email: 'alice@example.com',
    password: 'correct horse',
  })

  api.set('POST /api/auth/register', { status: 201, body: alice })
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText('Your account is ready. Please log in.')).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com')
})

test('a session that ends sends the user to log in and clears their data', async () => {
  stubApi({
    'GET /api/auth/me': { body: alice },
    'GET /api/requests': { status: 401, body: { code: 'UNAUTHENTICATED' } },
  })
  const { client } = open('/')
  await heading('Welcome, Alice')
  client.setQueryData(['old'], 'private')

  await client.fetchQuery({ queryKey: ['requests'], queryFn: () => apiFetch('/requests') }).catch(() => {})

  expect(await heading('Log in')).toBeInTheDocument()
  expect(client.getQueryData(['old'])).toBeUndefined()
})

test('an unreachable server can be tried again', async () => {
  stubApi({ 'GET /api/auth/me': { status: 503, body: { message: 'The server is starting.' } } })
  const { user } = open('/')
  // Two automatic retries come first.
  expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent('The server is starting.')

  stubApi({ 'GET /api/auth/me': { body: alice } })
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await heading('Welcome, Alice')).toBeInTheDocument()
}, 10_000)
