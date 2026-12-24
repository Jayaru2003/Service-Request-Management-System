import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { admin, alice, heading, open, stubApi } from '../test/app'

const laptop = {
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

const asAlice = { 'GET /api/auth/me': { body: alice } }
const pageOf = (items: unknown[], page = 1, totalPages = 1) => ({
  body: { items, page, limit: 10, totalItems: items.length * totalPages, totalPages },
})

/** The names of the progress steps, and the current one. */
const progress = () => {
  const steps = within(screen.getByRole('list', { name: 'Progress' }))
  return {
    steps: steps.getAllByRole('listitem').map((step) => step.textContent),
    current: steps.getByRole('listitem', { current: 'step' }).textContent,
  }
}

test('the dashboard shows counts by status and the latest requests', async () => {
  stubApi({
    ...asAlice,
    'GET /api/requests?limit=5': pageOf([laptop]),
    'GET /api/requests?status=PENDING&limit=1': pageOf([laptop], 1, 3),
  })
  open('/')

  expect(await screen.findByRole('link', { name: 'Pending 3' })).toHaveAttribute('href', '/requests?status=PENDING')
  expect(await screen.findByRole('link', { name: 'Resolved 0' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Broken laptop' })).toHaveAttribute('href', '/requests/7')
})

test('a new user is told that there are no requests yet', async () => {
  stubApi(asAlice)
  open('/')

  expect(await screen.findByText(/You have no requests yet/)).toBeInTheDocument()
})

test('a request is created after its mistakes are corrected', async () => {
  const api = stubApi({
    ...asAlice,
    'POST /api/requests': { status: 201, body: laptop },
    'GET /api/requests/7': { body: laptop },
  })
  const { user } = open('/requests/new')

  await user.click(await screen.findByRole('button', { name: 'Create request' }))
  expect(await screen.findByLabelText('Title')).toHaveAccessibleDescription('Title is required')
  expect(screen.getByLabelText('Category')).toHaveAccessibleDescription('Category is required')
  expect(api.bodySentTo('/api/requests')).toBeUndefined()

  await user.type(screen.getByLabelText('Title'), '  Broken laptop ')
  await user.type(screen.getByLabelText('Description'), 'It will not start.')
  await user.selectOptions(screen.getByLabelText('Category'), 'Technical')
  await user.selectOptions(screen.getByLabelText('Priority'), 'High')
  await user.click(screen.getByRole('button', { name: 'Create request' }))

  expect(await heading('Broken laptop')).toBeInTheDocument()
  expect(screen.getByText(/Your request was created/)).toBeInTheDocument()
  expect(api.bodySentTo('/api/requests')).toEqual({
    title: 'Broken laptop',
    description: 'It will not start.',
    category: 'TECHNICAL',
    priority: 'HIGH',
  })
})

test('editing starts from the saved values', async () => {
  const edited = { ...laptop, title: 'Broken laptop screen' }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'PUT /api/requests/7': { body: edited },
  })
  const { user } = open('/requests/7')

  await user.click(await screen.findByRole('link', { name: 'Edit' }))
  await user.type(await screen.findByDisplayValue('Broken laptop'), ' screen')
  api.set('GET /api/requests/7', { body: edited })
  await user.click(screen.getByRole('button', { name: 'Save changes' }))

  expect(await heading('Broken laptop screen')).toBeInTheDocument()
  expect(screen.getByText('Your changes were saved.')).toBeInTheDocument()
  expect(api.bodySentTo('/api/requests/7')).toEqual({
    title: 'Broken laptop screen',
    description: 'It will not start.',
    category: 'TECHNICAL',
    priority: 'HIGH',
    revision: 0,
  })
})

test('an outdated edit is refused, and can be kept', async () => {
  const newer = { ...laptop, title: 'Changed elsewhere', revision: 1 }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'PUT /api/requests/7': { status: 409, body: { code: 'OUTDATED_EDIT', message: 'Outdated' } },
  })
  const { user } = open('/requests/7/edit')
  await user.type(await screen.findByDisplayValue('Broken laptop'), '!')
  api.set('GET /api/requests/7', { body: newer })
  await user.click(screen.getByRole('button', { name: 'Save changes' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('This request was changed after you opened it')
  await user.click(await screen.findByRole('button', { name: 'Keep my changes' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Title')).toHaveValue('Broken laptop!')

  api.set('PUT /api/requests/7', { body: { ...newer, title: 'Broken laptop!', revision: 2 } })
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Your changes were saved.')).toBeInTheDocument()
  expect(api.lastBodySentTo('/api/requests/7')).toMatchObject({ title: 'Broken laptop!', revision: 1 })
})

test('an outdated edit can be replaced by the newer version', async () => {
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'PUT /api/requests/7': { status: 409, body: { code: 'OUTDATED_EDIT', message: 'Outdated' } },
  })
  const { user } = open('/requests/7/edit')
  await user.type(await screen.findByDisplayValue('Broken laptop'), '!')
  api.set('GET /api/requests/7', { body: { ...laptop, title: 'Changed elsewhere', revision: 1 } })
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await user.click(await screen.findByRole('button', { name: 'Load the newer version' }))

  expect(screen.getByLabelText('Title')).toHaveValue('Changed elsewhere')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a comment is added to the conversation', async () => {
  const comment = { id: 1, author: 'Root', byOwner: false, text: 'Which model?', createdAt: '2026-01-02T10:00:00Z' }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: { ...laptop, status: 'RESOLVED' } },
    'GET /api/requests/7/comments': { body: [comment] },
    'POST /api/requests/7/comments': { status: 500, body: { message: 'Try later.' } },
  })
  const { user } = open('/requests/7')
  expect(await screen.findByText('Which model?')).toBeInTheDocument()

  const field = screen.getByLabelText('Add a comment')
  await user.type(field, ' The blue one. ')
  await user.click(screen.getByRole('button', { name: 'Send comment' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Your comment was not added. Try later.')
  expect(field).toHaveValue(' The blue one. ')

  const answer = { ...comment, id: 2, author: 'Alice', byOwner: true, text: 'The blue one.' }
  api.set('POST /api/requests/7/comments', { status: 201, body: answer })
  api.set('GET /api/requests/7/comments', { body: [comment, answer] })
  await user.click(screen.getByRole('button', { name: 'Send comment' }))

  await waitFor(() =>
    expect(within(screen.getByRole('list', { name: 'Comments' })).getAllByRole('listitem')).toHaveLength(2),
  )
  expect(field).toHaveValue('')
  const [question, reply] = within(screen.getByRole('list', { name: 'Comments' })).getAllByRole('listitem')
  expect(question).toHaveTextContent('Support')
  expect(reply).not.toHaveTextContent('Support')
  expect(api.bodySentTo('/api/requests/7/comments')).toEqual({ text: 'The blue one.' })
})

test('the history mixes edits and status changes by time', async () => {
  const edit = { id: 1, field: 'PRIORITY', from: 'LOW', to: 'HIGH', changedBy: 'Alice', changedAt: '2026-01-01T11:00:00Z' }
  stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: { ...laptop, status: 'IN_PROGRESS' } },
    'GET /api/requests/7/history': {
      body: [
        { id: 1, from: 'PENDING', to: 'IN_PROGRESS', changedBy: 'Root', changedAt: '2026-01-01T12:00:00Z', message: null },
      ],
    },
    'GET /api/requests/7/edits': {
      body: [
        edit,
        { ...edit, id: 2, field: 'DESCRIPTION', from: 'Old text', to: 'New text' },
        { ...edit, id: 3, field: 'FILE', from: null, to: 'photo.png', changedAt: '2026-01-01T13:00:00Z' },
      ],
    },
  })
  open('/requests/7')

  const steps = within(await screen.findByRole('list', { name: 'History' })).getAllByRole('listitem')
  expect(steps).toHaveLength(5)
  expect(steps[1]).toHaveTextContent('Priority changed by Alice: Low → High')
  expect(steps[2]).toHaveTextContent('Old text')
  expect(steps[3]).toHaveTextContent('In progress by Root')
  expect(steps[4]).toHaveTextContent('File added by Alice: photo.png')
})

test('cancelling asks first', async () => {
  const cancelled = { ...laptop, status: 'CANCELLED' }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'DELETE /api/requests/7': { body: cancelled },
  })
  const { user } = open('/requests/7')

  await user.click(await screen.findByRole('button', { name: 'Cancel request' }))
  await user.click(screen.getByRole('button', { name: 'Keep it' }))
  expect(progress().current).toBe('Pending')

  await user.click(screen.getByRole('button', { name: 'Cancel request' }))
  api.set('GET /api/requests/7', { body: cancelled })
  await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))

  expect(await screen.findByText('The request was cancelled.')).toBeInTheDocument()
  expect(progress()).toEqual({ steps: ['Pending (done)', 'Cancelled'], current: 'Cancelled' })
  expect(api.bodySentTo('/api/requests/7')).toBeUndefined()
  expect(screen.queryByRole('button', { name: 'Cancel request' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
})

test('a message can be left when cancelling, and the history shows it', async () => {
  const cancelled = { ...laptop, status: 'CANCELLED' }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'DELETE /api/requests/7': { body: cancelled },
  })
  const { user } = open('/requests/7')

  await user.click(await screen.findByRole('button', { name: 'Cancel request' }))
  expect(screen.getByLabelText('Message (optional)')).toHaveFocus()
  await user.type(screen.getByLabelText('Message (optional)'), ' It works again. ')
  api.set('GET /api/requests/7', { body: cancelled })
  api.set('GET /api/requests/7/history', {
    body: [
      {
        id: 1,
        from: 'PENDING',
        to: 'CANCELLED',
        changedBy: 'Alice',
        changedAt: '2026-01-02T10:00:00Z',
        message: 'It works again.',
      },
    ],
  })
  await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))

  expect(await screen.findByText('It works again.')).toBeInTheDocument()
  expect(api.bodySentTo('/api/requests/7')).toEqual({ message: 'It works again.' })
})

test('a cancellation that comes too late is explained', async () => {
  const api = stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: laptop },
    'DELETE /api/requests/7': { status: 409, body: { message: 'It is already resolved.' } },
  })
  const { user } = open('/requests/7')

  await user.click(await screen.findByRole('button', { name: 'Cancel request' }))
  api.set('GET /api/requests/7', { body: { ...laptop, status: 'RESOLVED' } })
  await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))

  await waitFor(() => expect(progress().current).toBe('Resolved'))
  expect(await screen.findByRole('alert')).toHaveTextContent('The request was not changed. It is already resolved.')
})

test.each([
  ['PENDING', alice, true, true, false],
  ['IN_PROGRESS', alice, false, true, false],
  ['RESOLVED', alice, false, false, false],
  ['CANCELLED', alice, false, false, false],
  ['PENDING', admin, false, true, true],
  ['RESOLVED', admin, false, false, false],
])('a %s request offers $1.role only the allowed actions', async (status, viewer, edit, cancel, work) => {
  stubApi({
    'GET /api/auth/me': { body: viewer },
    'GET /api/requests/7': { body: { ...laptop, status } },
  })
  open('/requests/7')

  await heading('Broken laptop')
  expect(screen.queryAllByRole('link', { name: 'Edit' })).toHaveLength(edit ? 1 : 0)
  expect(screen.queryAllByRole('button', { name: 'Cancel request' })).toHaveLength(cancel ? 1 : 0)
  expect(screen.queryAllByRole('button', { name: 'Start work' })).toHaveLength(work ? 1 : 0)
})

test('the history shows who changed the status', async () => {
  const change = { id: 1, from: 'PENDING', to: 'IN_PROGRESS', changedBy: 'Root', changedAt: '2026-01-02T10:00:00Z' }
  stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: { ...laptop, status: 'CANCELLED' } },
    'GET /api/requests/7/history': {
      body: [change, { ...change, id: 2, from: 'IN_PROGRESS', to: 'CANCELLED', changedBy: 'Alice' }],
    },
  })
  open('/requests/7')

  const history = await screen.findByRole('list', { name: 'History' })
  const steps = within(history).getAllByRole('listitem')
  expect(steps).toHaveLength(3)
  expect(steps[0]).toHaveTextContent('Request created by Alice')
  expect(steps[1]).toHaveTextContent('In progress by Root')
  expect(steps[2]).toHaveTextContent('Cancelled by Alice')
  expect(screen.queryByText(/were not recorded/)).not.toBeInTheDocument()
})

test('a request that changed before history existed says so', async () => {
  stubApi({ ...asAlice, 'GET /api/requests/7': { body: { ...laptop, status: 'RESOLVED' } } })
  open('/requests/7')

  expect(await screen.findByText('Earlier status changes were not recorded.')).toBeInTheDocument()
})

test('a request that can no longer be edited has no form', async () => {
  stubApi({ ...asAlice, 'GET /api/requests/7': { body: { ...laptop, status: 'RESOLVED' } } })
  open('/requests/7/edit')

  expect(await heading('This request cannot be edited')).toBeInTheDocument()
})

test('an unknown request is reported', async () => {
  stubApi({ ...asAlice, 'GET /api/requests/8': { status: 404, body: { code: 'NOT_FOUND' } } })
  open('/requests/8')

  expect(await heading('Request not found')).toBeInTheDocument()
})

test('filters and pages are sent to the server, and a new filter returns to page 1', async () => {
  const api = stubApi({ ...asAlice, 'GET /api/requests': pageOf([laptop], 1, 3) })
  const { user } = open('/requests')
  const lastUrl = () => api.urls().at(-1)

  await user.click(await screen.findByRole('button', { name: 'Next' }))
  await waitFor(() => expect(lastUrl()).toBe('/api/requests?page=2'))

  await user.selectOptions(screen.getByLabelText('Status'), 'In progress')
  await waitFor(() => expect(lastUrl()).toContain('status=IN_PROGRESS'))
  expect(lastUrl()).toContain('page=1')

  await user.type(screen.getByLabelText('Search title or description'), 'laptop{Enter}')
  await waitFor(() => expect(lastUrl()).toContain('search=laptop'))
  expect(lastUrl()).toContain('status=IN_PROGRESS')

  await user.selectOptions(screen.getByLabelText('Sort by'), 'Highest priority')
  await waitFor(() => expect(lastUrl()).toContain('sort=priority&order=desc'))
})

test('filters in the address are applied, and can be cleared when nothing matches', async () => {
  const api = stubApi({ ...asAlice, 'GET /api/requests?page=1': pageOf([laptop]) })
  const { user } = open('/requests?search=printer&status=RESOLVED')

  expect(await screen.findByText('No requests match these filters.')).toBeInTheDocument()
  expect(api.urls()).toContain('/api/requests?search=printer&status=RESOLVED&page=1')
  expect(screen.getByLabelText('Search title or description')).toHaveValue('printer')

  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  const table = await screen.findByRole('table')
  expect(within(table).getByRole('link', { name: 'Broken laptop' })).toBeInTheDocument()
  expect(screen.getByLabelText('Search title or description')).toHaveValue('')
})

test('a page past the end leads back to the first one', async () => {
  stubApi({
    ...asAlice,
    'GET /api/requests?page=9': { body: { items: [], page: 9, limit: 10, totalItems: 1, totalPages: 1 } },
    'GET /api/requests?page=1': pageOf([laptop]),
  })
  const { user } = open('/requests?page=9')

  await user.click(await screen.findByRole('button', { name: 'Go to the first page' }))

  expect(await screen.findByRole('link', { name: 'Broken laptop' })).toBeInTheDocument()
})

test.each([
  ['PENDING', [], ['Pending', 'In progress', 'Resolved'], 'Pending'],
  ['IN_PROGRESS', [], ['Pending (done)', 'In progress', 'Resolved'], 'In progress'],
  ['RESOLVED', [], ['Pending (done)', 'In progress (done)', 'Resolved'], 'Resolved'],
  ['CANCELLED', ['IN_PROGRESS', 'CANCELLED'], ['Pending (done)', 'In progress (done)', 'Cancelled'], 'Cancelled'],
])('the progress of a request that is %s', async (status, changes, steps, current) => {
  const history = changes.map((to, index) => ({
    id: index,
    from: index ? changes[index - 1] : 'PENDING',
    to,
    changedBy: 'Root',
    changedAt: '2026-01-02T10:00:00Z',
    message: null,
  }))
  stubApi({
    ...asAlice,
    'GET /api/requests/7': { body: { ...laptop, status } },
    'GET /api/requests/7/history': { body: history },
  })
  open('/requests/7')

  await screen.findByRole('list', { name: 'Progress' })
  await waitFor(() => expect(progress()).toEqual({ steps, current }))
})

test('the link back returns to the same filters, even after an action', async () => {
  const cancelled = { ...laptop, status: 'CANCELLED' }
  const api = stubApi({
    ...asAlice,
    'GET /api/requests': pageOf([laptop]),
    'GET /api/requests/7': { body: laptop },
    'DELETE /api/requests/7': { body: cancelled },
  })
  const { user } = open('/requests?priority=HIGH&page=2')

  await user.click(await screen.findByRole('link', { name: 'Broken laptop' }))
  await user.click(await screen.findByRole('button', { name: 'Cancel request' }))
  api.set('GET /api/requests/7', { body: cancelled })
  await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))
  await screen.findByText('The request was cancelled.')

  expect(screen.getByRole('link', { name: 'Back to requests' })).toHaveAttribute('href', '/requests?priority=HIGH&page=2')
})

test('a request opened directly links back to the whole list', async () => {
  stubApi({ ...asAlice, 'GET /api/requests/7': { body: laptop } })
  open('/requests/7')

  expect(await screen.findByRole('link', { name: 'Back to requests' })).toHaveAttribute('href', '/requests')
})
