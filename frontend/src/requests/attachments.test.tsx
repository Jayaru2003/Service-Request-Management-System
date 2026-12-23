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
const photo = { id: 3, name: 'photo.png', contentType: 'image/png', size: 2048, createdAt: request.createdAt }
const FILES = 'GET /api/requests/7/attachments'
const UPLOAD = 'POST /api/requests/7/attachments'
const page = (user: unknown, status = 'PENDING', files: unknown[] = [photo]) => ({
  'GET /api/auth/me': { body: user },
  'GET /api/requests/7': { body: { ...request, status } },
  [FILES]: { body: files },
})
const png = (name: string, size = 10) => new File([new Uint8Array(size)], name, { type: 'image/png' })

test('an owner adds a file', async () => {
  const api = stubApi({ ...page(alice, 'PENDING', []), [UPLOAD]: { status: 201, body: photo } })
  const { user } = open('/requests/7')
  expect(await screen.findByText('No files are attached.')).toBeInTheDocument()

  api.set(FILES, { body: [photo] })
  await user.upload(screen.getByLabelText('Add files'), png('photo.png'))

  expect(await screen.findByText('photo.png was added.')).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'Download photo.png' })).toHaveAttribute(
    'href',
    '/api/requests/7/attachments/3',
  )
  expect(screen.getByText('2 KB')).toBeInTheDocument()
})

async function fillIn(user: ReturnType<typeof open>['user']) {
  await user.type(await screen.findByLabelText('Title'), 'Broken laptop')
  await user.type(screen.getByLabelText('Description'), 'It will not start.')
  await user.selectOptions(screen.getByLabelText('Category'), 'Technical')
}

test('files chosen for a new request are uploaded once it is created', async () => {
  const api = stubApi({
    ...page(alice),
    'POST /api/requests': { status: 201, body: request },
    [UPLOAD]: { status: 201, body: photo },
  })
  const { user } = open('/requests/new')
  await fillIn(user)

  await user.upload(screen.getByLabelText('Files (optional)'), [png('photo.png'), png('wrong.png')])
  await user.upload(screen.getByLabelText('Files (optional)'), png('second.png'))
  await user.click(screen.getByRole('button', { name: 'Remove wrong.png' }))
  expect(api.calls()).not.toContain(UPLOAD)
  await user.click(screen.getByRole('button', { name: 'Create request' }))

  expect(await screen.findByText('Your request was created.')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  const changes = api.calls().filter((call) => call.startsWith('POST'))
  expect(changes).toEqual(['POST /api/requests', UPLOAD, UPLOAD])
})

test('a new request is kept when one of its files is rejected', async () => {
  stubApi({
    ...page(alice, 'PENDING', []),
    'POST /api/requests': { status: 201, body: request },
    [UPLOAD]: { status: 400, body: { code: 'INVALID_FILE', message: 'This file is empty.' } },
  })
  const { user } = open('/requests/new')
  await fillIn(user)
  await user.upload(screen.getByLabelText('Files (optional)'), png('empty.png', 0))
  await user.click(screen.getByRole('button', { name: 'Create request' }))

  expect(await screen.findByText('Your request was created.')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('empty.png was not added. This file is empty.')
})

test('files that break the limits cannot be chosen for a new request', async () => {
  stubApi(page(alice))
  const { user } = open('/requests/new')
  const field = await screen.findByLabelText('Files (optional)')

  await user.upload(field, png('huge.png', 5 * 1024 * 1024 + 1))
  expect(field).toHaveAccessibleDescription('huge.png is larger than 5 MB.')

  await user.upload(field, [1, 2, 3, 4, 5, 6].map((n) => png(`${n}.png`)))
  expect(field).toHaveAccessibleDescription('A request can have at most 5 files.')
  expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument()
})

test('a file that is too large is not uploaded', async () => {
  const api = stubApi(page(alice, 'PENDING', []))
  const { user } = open('/requests/7')

  const field = await screen.findByLabelText('Add files')
  const before = api.urls().filter((url) => url.endsWith('/attachments')).length
  await user.upload(field, png('huge.png', 5 * 1024 * 1024 + 1))

  expect(await screen.findByRole('alert')).toHaveTextContent('huge.png was not added. A file can be at most 5 MB.')
  // Only the list is loaded again.
  await waitFor(() => expect(api.urls().filter((url) => url.endsWith('/attachments'))).toHaveLength(before + 1))
})

test('a file the server rejects is named', async () => {
  stubApi({ ...page(alice), [UPLOAD]: { status: 400, body: { code: 'INVALID_FILE', message: 'This file is empty.' } } })
  const { user } = open('/requests/7')

  await user.upload(await screen.findByLabelText('Add files'), png('empty.png', 0))

  expect(await screen.findByRole('alert')).toHaveTextContent('empty.png was not added. This file is empty.')
})

test('removing a file asks first', async () => {
  const api = stubApi({ ...page(alice), 'DELETE /api/requests/7/attachments/3': { status: 204 } })
  const { user } = open('/requests/7')

  const row = within(await screen.findByRole('listitem', { name: 'photo.png' }))
  await user.click(row.getByRole('button', { name: 'Remove' }))
  api.set(FILES, { body: [] })
  await user.click(row.getByRole('button', { name: 'Yes, remove it' }))

  expect(await screen.findByText('photo.png was removed.')).toBeInTheDocument()
  expect(await screen.findByText('No files are attached.')).toBeInTheDocument()
})

test.each([
  ['the owner, once work has started', alice, 'IN_PROGRESS', true],
  ['the owner of a closed request', alice, 'RESOLVED', false],
  ['an admin', admin, 'PENDING', false],
])('%s can download files but not remove them', async (_, user, status, canAdd) => {
  stubApi(page(user, status))
  open('/requests/7')

  expect(await screen.findByRole('link', { name: 'Download photo.png' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  expect(screen.queryAllByLabelText('Add files')).toHaveLength(canAdd ? 1 : 0)
})

test('an admin can view a file without downloading it, unless browsers cannot show its type', async () => {
  const report = {
    ...photo,
    id: 4,
    name: 'report.docx',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  }
  stubApi(page(admin, 'PENDING', [photo, report]))
  open('/requests/7')

  const view = await screen.findByRole('link', { name: 'View photo.png (opens in a new tab)' })
  expect(view).toHaveAttribute('href', '/api/requests/7/attachments/3?view=true')
  expect(view).toHaveAttribute('target', '_blank')
  expect(view).not.toHaveAttribute('download')
  expect(screen.getByRole('link', { name: 'Download report.docx' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /View report/ })).not.toBeInTheDocument()
})

test('a request with five files accepts no more', async () => {
  stubApi(page(alice, 'PENDING', [1, 2, 3, 4, 5].map((id) => ({ ...photo, id, name: `${id}.png` }))))
  open('/requests/7')

  await heading('Broken laptop')
  expect(await screen.findByText('This request has the maximum of 5 files.')).toBeInTheDocument()
  expect(screen.queryByLabelText('Add files')).not.toBeInTheDocument()
})
