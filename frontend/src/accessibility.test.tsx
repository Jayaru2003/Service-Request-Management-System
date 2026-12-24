import { screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { beforeAll, expect, test } from 'vitest'
import { admin, alice, heading, open, stubApi } from './test/app'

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
const account = { ...alice, active: true, createdAt: request.createdAt, updatedAt: request.updatedAt }
const pageOf = (item: unknown, totalPages = 1) => ({
  body: { items: [item], page: 1, limit: 10, totalItems: totalPages * 10, totalPages },
})
const api = {
  'GET /api/requests': pageOf(request),
  'GET /api/requests/7': { body: request },
  'GET /api/requests/7/attachments': {
    body: [{ id: 3, name: 'photo.png', contentType: 'image/png', size: 2048, createdAt: request.createdAt }],
  },
  'GET /api/requests/7/comments': { body: [{ id: 1, author: 'Root', byOwner: false, text: 'Which model?', createdAt: request.createdAt }] },
  'GET /api/requests/7/edits': {
    body: [{ id: 1, field: 'DESCRIPTION', from: 'Old', to: 'New', changedBy: 'Alice', changedAt: request.createdAt }],
  },
  'GET /api/users': pageOf(account),
  'GET /api/requests/statistics': {
    body: {
      openByCategory: [{ category: 'BILLING', count: 2 }],
      createdByDay: [{ date: '2026-01-07', count: 1 }],
      createdByWeek: [{ weekStart: '2026-01-05', count: 3 }],
      createdByMonth: [{ monthStart: '2026-01-01', count: 3 }],
    },
  },
}

// As index.html does.
beforeAll(() => {
  document.documentElement.lang = 'en'
})

test.each([
  ['/login', null, 'Log in'],
  ['/forgot-password', null, 'Forgot your password?'],
  ['/reset-password#token', null, 'Choose a new password'],
  ['/', { ...alice, mustChangePassword: true }, 'Choose your password'],
  ['/', alice, 'Welcome, Alice'],
  ['/requests', alice, 'My requests'],
  ['/requests/new', alice, 'New request'],
  ['/requests/7', alice, 'Broken laptop'],
  ['/requests', admin, 'All requests'],
  ['/requests/7', admin, 'Broken laptop'],
  ['/requests/7/edit', alice, 'Edit request'],
  ['/account/password', alice, 'Change password'],
  ['/admin', admin, 'Admin dashboard'],
  ['/admin/categories', admin, 'Categories'],
  ['/admin/users', admin, 'Users'],
  ['/admin/users/new', admin, 'Create user'],
])('%s has no detectable accessibility problems (%#)', async (path, user, title) => {
  stubApi(user ? { ...api, 'GET /api/auth/me': { body: user } } : api)
  open(path)
  await heading(title)
  await waitFor(() => expect(screen.queryByText('Loading…')).not.toBeInTheDocument())

  // jsdom draws nothing, so colours cannot be checked here.
  const { violations } = await axe.run(document, { rules: { 'color-contrast': { enabled: false } } })

  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`)).toEqual([])
})

test('opening a page moves focus to its heading, but the first page and filters do not', async () => {
  stubApi({ ...api, 'GET /api/auth/me': { body: alice } })
  const { user } = open('/')
  await heading('Welcome, Alice')
  expect(document.body).toHaveFocus()

  await user.click(screen.getByRole('link', { name: 'My requests' }))
  expect(await heading('My requests')).toHaveFocus()

  const status = screen.getByLabelText('Status')
  await user.selectOptions(status, 'Pending')
  expect(status).toHaveFocus()

  // This page is shown only after its request has loaded.
  await user.click(await screen.findByRole('link', { name: 'Broken laptop' }))
  expect(await heading('Broken laptop')).toHaveFocus()
})

test('focus stays on the page when an action removes its own button', async () => {
  stubApi({ ...api, 'GET /api/auth/me': { body: admin }, 'PATCH /api/users/1': { body: account } })
  const { user } = open('/admin/users')

  const row = within(await screen.findByRole('listitem', { name: 'Alice' }))
  await user.click(row.getByRole('button', { name: 'Deactivate' }))
  expect(screen.getByRole('button', { name: 'Yes, deactivate' })).toHaveFocus()
  await user.keyboard('{Enter}')

  expect(await screen.findByText('Alice was deactivated.')).toBeInTheDocument()
  expect(screen.getByRole('main')).toHaveFocus()
})

test('the next page of a list is read from its top', async () => {
  stubApi({ ...api, 'GET /api/auth/me': { body: alice }, 'GET /api/requests': pageOf(request, 2) })
  const { user } = open('/requests')

  await user.click(await screen.findByRole('button', { name: 'Next' }))

  expect(screen.getByRole('main')).toHaveFocus()
})

test('a list that fails to load can be tried again', async () => {
  const stub = stubApi({
    ...api,
    'GET /api/auth/me': { body: alice },
    'GET /api/requests': { status: 400, body: { message: 'Page must be at least 1' } },
  })
  const { user } = open('/requests')
  expect(await screen.findByRole('alert')).toHaveTextContent('Page must be at least 1')

  stub.set('GET /api/requests', pageOf(request))
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('link', { name: 'Broken laptop' })).toBeInTheDocument()
})
