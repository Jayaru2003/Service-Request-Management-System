import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { admin, alice, heading, open, stubApi } from '../test/app'

const request = {
  id: 7,
  title: 'Broken laptop',
  description: 'It will not start.',
  category: 'TECHNICAL',
  priority: 'HIGH',
  status: 'PENDING',
  owner: { id: alice.id, name: alice.name, email: alice.email },
  revision: 0,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
}
const account = (user: object, changes = {}) => ({
  ...user,
  active: true,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
  ...changes,
})
const pageOf = (...items: unknown[]) => ({
  body: { items, page: 1, limit: 10, totalItems: items.length, totalPages: 1 },
})
const asAdmin = { 'GET /api/auth/me': { body: admin } }

const row = async (name: string) => within(await screen.findByRole('listitem', { name }))

test('the admin dashboard shows who has waited the longest', async () => {
  stubApi({
    ...asAdmin,
    'GET /api/requests?status=PENDING&sort=createdAt&order=asc&limit=5': pageOf(request),
  })
  open('/admin')

  expect(await screen.findByRole('link', { name: 'Broken laptop' })).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: 'Alice' })).toBeInTheDocument()
})

test('the admin dashboard charts open requests and new requests by day, week or month', async () => {
  stubApi({
    ...asAdmin,
    'GET /api/requests/statistics': {
      body: {
        openByCategory: [{ category: 'TECHNICAL', count: 0 }, { category: 'BILLING', count: 2 }],
        createdByDay: [{ date: '2026-01-06', count: 0 }, { date: '2026-01-07', count: 2 }],
        createdByWeek: [{ weekStart: '2025-12-29', count: 1 }, { weekStart: '2026-01-05', count: 3 }],
        createdByMonth: [{ monthStart: '2025-12-01', count: 5 }, { monthStart: '2026-01-01', count: 4 }],
      },
    },
  })
  const { user } = open('/admin')

  const texts = async (name: RegExp) =>
    within(await screen.findByRole('list', { name })).getAllByRole('listitem').map((item) => item.textContent)
  expect(await texts(/^Open requests by category/)).toEqual(['Technical 0', 'Billing 2'])
  expect(await texts(/^New requests by week/)).toEqual(['29 Dec 1', '5 Jan 3'])

  await user.selectOptions(screen.getByLabelText('Show'), 'Daily')
  expect(await texts(/^New requests by day/)).toEqual(['6 Jan 0', '7 Jan 2'])
  await user.selectOptions(screen.getByLabelText('Show'), 'Monthly')
  expect(await texts(/^New requests by month/)).toEqual(['Dec 5', 'Jan 4'])
})

test('the request list shows owners to admins, without a button to create', async () => {
  stubApi({ ...asAdmin, 'GET /api/requests': pageOf(request) })
  open('/requests')

  expect(await screen.findByRole('cell', { name: 'Alice' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'New request' })).not.toBeInTheDocument()
})

test('an admin starts and resolves a request', async () => {
  const started = { ...request, status: 'IN_PROGRESS' }
  const resolved = { ...request, status: 'RESOLVED' }
  const api = stubApi({
    ...asAdmin,
    'GET /api/requests/7': { body: request },
    'PATCH /api/requests/7/status': { body: started },
  })
  const { user } = open('/requests/7')

  const startWork = await screen.findByRole('button', { name: 'Start work' })
  api.set('GET /api/requests/7', { body: started })
  await user.click(startWork)
  expect(await screen.findByText('The request is now in progress.')).toBeInTheDocument()
  expect(api.bodySentTo('/api/requests/7/status')).toEqual({ status: 'IN_PROGRESS' })

  await user.click(await screen.findByRole('button', { name: 'Mark as resolved' }))
  api.set('PATCH /api/requests/7/status', { body: resolved })
  api.set('GET /api/requests/7', { body: resolved })
  await user.type(screen.getByLabelText('Message (optional)'), 'Replaced the battery.')
  await user.click(screen.getByRole('button', { name: 'Yes, it is resolved' }))

  expect(api.lastBodySentTo('/api/requests/7/status')).toEqual({
    status: 'RESOLVED',
    message: 'Replaced the battery.',
  })
  expect(await screen.findByText('The request was resolved.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cancel request' })).not.toBeInTheDocument()
})

test('the CSV link and the list use the same filters', async () => {
  const api = stubApi({ ...asAdmin, 'GET /api/requests': pageOf(request) })
  const { user } = open('/requests?status=PENDING&page=2')

  await user.selectOptions(await screen.findByLabelText('Priority'), 'High')

  await waitFor(() => expect(api.urls().some((url) => url.includes('priority=HIGH'))).toBe(true))
  const href = screen.getByRole('link', { name: 'Download CSV' }).getAttribute('href')
  expect(href).toMatch(/^\/api\/requests\/export\?/)
  expect(href).toContain('status=PENDING')
  expect(href).toContain('priority=HIGH')
  expect(href).not.toContain('page=')
})

test('deactivating a user asks first, and activating does not', async () => {
  const inactive = account(alice, { active: false })
  const api = stubApi({
    ...asAdmin,
    'GET /api/users': pageOf(account(alice), account(admin)),
    'PATCH /api/users/1': { body: inactive },
  })
  const { user } = open('/admin/users')

  await user.click((await row('Alice')).getByRole('button', { name: 'Deactivate' }))
  expect(api.bodySentTo('/api/users/1')).toBeUndefined()
  api.set('GET /api/users', pageOf(inactive, account(admin)))
  await user.click(screen.getByRole('button', { name: 'Yes, deactivate' }))

  expect(await screen.findByText('Alice was deactivated.')).toBeInTheDocument()
  expect(api.bodySentTo('/api/users/1')).toEqual({ active: false })
  await user.click(await (await row('Alice')).findByRole('button', { name: 'Activate' }))
  expect(await screen.findByText('Alice can log in again.')).toBeInTheDocument()
})

test('a refused change is explained', async () => {
  stubApi({
    ...asAdmin,
    'GET /api/users': pageOf(account(admin)),
    'PATCH /api/users/2': { status: 409, body: { code: 'LAST_ADMIN', message: 'You are the last admin.' } },
  })
  const { user } = open('/admin/users')

  await user.click((await row('Root')).getByRole('button', { name: 'Remove admin role' }))
  expect(screen.getByText(/Remove your own admin role\?/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Yes, remove it' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Root was not changed. You are the last admin.')
})

test('admins who remove their own role leave the admin pages', async () => {
  const api = stubApi({
    ...asAdmin,
    'GET /api/users': pageOf(account(admin)),
    'PATCH /api/users/2': { body: account(admin, { role: 'USER' }) },
  })
  const { user } = open('/admin/users')

  await user.click((await row('Root')).getByRole('button', { name: 'Remove admin role' }))
  api.set('GET /api/auth/me', { body: { ...admin, role: 'USER' } })
  api.set('GET /api/users', { status: 403, body: { code: 'FORBIDDEN' } })
  await user.click(screen.getByRole('button', { name: 'Yes, remove it' }))

  expect(await heading('You do not have access to this page')).toBeInTheDocument()
})

test('an admin who was demoted by someone else finds out on the next request', async () => {
  const api = stubApi({ ...asAdmin, 'GET /api/users': pageOf(account(alice)) })
  const { user } = open('/admin/users')
  await row('Alice')

  api.set('GET /api/auth/me', { body: { ...admin, role: 'USER' } })
  api.set('GET /api/users', { status: 403, body: { code: 'FORBIDDEN' } })
  await user.selectOptions(screen.getByLabelText('Role'), 'Admin')

  expect(await heading('You do not have access to this page')).toBeInTheDocument()
})

test('user filters are sent to the server', async () => {
  const api = stubApi({ ...asAdmin, 'GET /api/users': pageOf() })
  const { user } = open('/admin/users')

  await user.selectOptions(await screen.findByLabelText('Account'), 'Deactivated')
  await user.type(screen.getByLabelText('Search name or email'), 'ali{Enter}')

  await waitFor(() => expect(api.urls()).toContain('/api/users?search=ali&active=false&page=1'))
  expect(await screen.findByText('No users match these filters.')).toBeInTheDocument()
})

test('an admin creates a user and sees the login details once', async () => {
  const taken = { code: 'EMAIL_TAKEN', message: 'An account with this email already exists.' }
  const api = stubApi({
    ...asAdmin,
    'GET /api/users': pageOf(account(admin)),
    'POST /api/users': { status: 409, body: taken },
  })
  const { user } = open('/admin/users')
  await user.click(await screen.findByRole('link', { name: 'Create user' }))

  await user.type(await screen.findByLabelText('Name'), 'Dana')
  await user.type(screen.getByLabelText('Email'), 'dana@example.com')
  await user.click(screen.getByRole('button', { name: 'Generate password' }))
  const password = screen.getByLabelText<HTMLInputElement>('Temporary password').value
  expect(password).toMatch(/^[a-z2-9]{12}$/)
  await user.click(screen.getByRole('button', { name: 'Create user' }))
  expect(await screen.findByText(taken.message)).toBeInTheDocument()

  api.set('POST /api/users', { status: 201, body: account(alice) })
  await user.click(screen.getByRole('button', { name: 'Create user' }))

  expect(await screen.findByText(password)).toBeInTheDocument()
  expect(screen.getByText('dana@example.com')).toBeInTheDocument()
  expect(api.bodySentTo('/api/users')).toEqual({ name: 'Dana', email: 'dana@example.com', role: 'USER', password })
})

test('resetting a password asks first and then shows the new one', async () => {
  const api = stubApi({
    ...asAdmin,
    'GET /api/users': pageOf(account(alice), account(admin)),
    'PUT /api/users/1/password': { status: 204 },
  })
  const { user } = open('/admin/users')

  await user.click((await row('Alice')).getByRole('button', { name: 'Reset password' }))
  expect(api.bodySentTo('/api/users/1/password')).toBeUndefined()
  await user.click(screen.getByRole('button', { name: 'Yes, reset it' }))

  const message = await screen.findByText(/new temporary password for Alice/)
  expect(message).toHaveTextContent(api.bodySentTo('/api/users/1/password').password)
  expect((await row('Root')).queryByRole('button', { name: 'Reset password' })).not.toBeInTheDocument()
})
