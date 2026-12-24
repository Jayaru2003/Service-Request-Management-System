import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { apiFetch } from './api/client'
import { admin, alice, heading, open, stubApi } from './test/app'

async function logIn(user: UserEvent) {
  await user.type(await screen.findByLabelText('Email'), 'someone@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct horse')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

test('a user logs in, sees their dashboard and logs out', async () => {
  const api = stubApi({ 'POST /api/auth/login': { body: alice }, 'POST /api/auth/logout': { status: 204 } })
  const { user } = open('/')

  await logIn(user)
  expect(await heading('Welcome, Alice')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument()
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

test('a typed password can be shown and hidden again', async () => {
  stubApi({})
  const { user } = open('/login')
  const password = await screen.findByLabelText('Password')

  await user.type(password, 'correct horse')
  expect(password).toHaveAttribute('type', 'password')
  await user.click(screen.getByRole('button', { name: 'Show password' }))
  expect(password).toHaveAttribute('type', 'text')
  expect(password).toHaveValue('correct horse')

  await user.click(screen.getByRole('button', { name: 'Hide password' }))
  expect(password).toHaveAttribute('type', 'password')
})

test('a temporary password must be replaced before anything else opens', async () => {
  const api = stubApi({
    'POST /api/auth/login': { body: { ...alice, mustChangePassword: true } },
    'POST /api/auth/password': { body: alice },
  })
  const { user } = open('/')

  await logIn(user)
  expect(await heading('Choose your password')).toBeInTheDocument()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

  await user.type(screen.getByLabelText('Temporary password'), 'correct horse')
  await user.type(screen.getByLabelText('New password'), 'battery staple')
  await user.type(screen.getByLabelText('Confirm new password'), 'battery staple')
  await user.click(screen.getByRole('button', { name: 'Change password' }))

  expect(await heading('Welcome, Alice')).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/password')).toEqual({
    currentPassword: 'correct horse',
    newPassword: 'battery staple',
  })
})

test('a user changes their password at any time, and mistakes appear on the field', async () => {
  const wrong = { code: 'INCORRECT_PASSWORD', message: 'Your current password is incorrect.' }
  const api = stubApi({
    'GET /api/auth/me': { body: alice },
    'POST /api/auth/password': { status: 400, body: wrong },
  })
  const { user } = open('/')
  await user.click(await screen.findByRole('link', { name: 'Change password' }))
  const submit = await screen.findByRole('button', { name: 'Change password' })

  await user.type(screen.getByLabelText('New password'), 'short')
  await user.type(screen.getByLabelText('Confirm new password'), 'different')
  await user.click(submit)
  expect(await screen.findByText('Current password is required')).toBeInTheDocument()
  expect(screen.getByLabelText('New password')).toHaveAccessibleDescription('Password must be at least 8 characters')
  expect(screen.getByText('Passwords do not match')).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/password')).toBeUndefined()

  await user.type(screen.getByLabelText('Current password'), 'not my password')
  for (const label of ['New password', 'Confirm new password']) {
    await user.clear(screen.getByLabelText(label))
    await user.type(screen.getByLabelText(label), 'battery staple')
  }
  await user.click(submit)
  expect(await screen.findByText(wrong.message)).toBeInTheDocument()

  api.set('POST /api/auth/password', { body: alice })
  await user.click(submit)
  expect(await screen.findByText(/Your password was changed/)).toBeInTheDocument()
  expect(screen.getByLabelText('New password')).toHaveValue('')
})

test('a forgotten password is replaced through an emailed link', async () => {
  const api = stubApi({
    'POST /api/auth/password-reset': { status: 204 },
  })
  const { user } = open('/login')

  await user.click(await screen.findByRole('link', { name: 'Forgot your password?' }))
  await user.type(await screen.findByLabelText('Email'), 'alice@example.com')
  await user.click(screen.getByRole('button', { name: 'Send link' }))

  expect(await screen.findByText(/If alice@example.com has an account/)).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/password-reset')).toEqual({ email: 'alice@example.com' })
})

test('the emailed link sets a new password, and an old link is explained', async () => {
  const expired = { code: 'INVALID_RESET_LINK', message: 'This link has expired.' }
  const api = stubApi({ 'POST /api/auth/password-reset/confirm': { status: 400, body: expired } })
  const { user } = open('/reset-password#secret-token')
  const save = await screen.findByRole('button', { name: 'Save password' })

  await user.type(screen.getByLabelText('New password'), 'battery staple')
  await user.click(save)
  expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()

  await user.type(screen.getByLabelText('Confirm new password'), 'battery staple')
  await user.click(save)
  expect(await screen.findByRole('alert')).toHaveTextContent('This link has expired.')

  api.set('POST /api/auth/password-reset/confirm', { status: 204 })
  await user.click(save)
  expect(await screen.findByText(/Your password was changed/)).toBeInTheDocument()
  expect(api.bodySentTo('/api/auth/password-reset/confirm')).toEqual({
    token: 'secret-token',
    newPassword: 'battery staple',
  })
  await user.click(screen.getByRole('link', { name: 'Go to log in' }))
  expect(await heading('Log in')).toBeInTheDocument()
})

test('a reset link without its token cannot be used', async () => {
  stubApi({})
  open('/reset-password')

  expect(await screen.findByRole('alert')).toHaveTextContent('This link is incomplete.')
  expect(screen.queryByRole('button', { name: 'Save password' })).not.toBeInTheDocument()
})

test('visitors cannot register', async () => {
  stubApi({})
  open('/register')

  expect(await heading('Log in')).toBeInTheDocument()
  expect(screen.getByText(/Ask your administrator/)).toBeInTheDocument()
})

test('a session that ends sends the user to log in and clears their data', async () => {
  const api = stubApi({ 'GET /api/auth/me': { body: alice } })
  const { client } = open('/')
  await heading('Welcome, Alice')
  api.set('GET /api/requests', { status: 401, body: { code: 'UNAUTHENTICATED' } })
  client.setQueryData(['old'], 'private')

  await client.fetchQuery({ queryKey: ['next'], queryFn: () => apiFetch('/requests') }).catch(() => {})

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
