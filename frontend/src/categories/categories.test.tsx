import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { admin, alice, categories, heading, open, stubApi } from '../test/app'

const asAdmin = { 'GET /api/auth/me': { body: admin } }
const asAlice = { 'GET /api/auth/me': { body: alice } }
const billing = { code: 'BILLING', name: 'Billing', active: true }
const withBilling = (changes: object) =>
  categories.map((category) => (category.code === 'BILLING' ? { ...category, ...changes } : category))
const request = {
  id: 7,
  title: 'Charged twice',
  description: 'See my invoice.',
  category: 'BILLING',
  priority: 'HIGH',
  status: 'PENDING',
  owner: { id: alice.id, name: alice.name, email: alice.email },
  revision: 0,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
}
const row = async (name: string) => within(await screen.findByRole('listitem', { name }))
const optionsOf = (label: string) =>
  within(screen.getByLabelText(label)).getAllByRole('option').map((option) => option.textContent)

test('an admin adds a category after correcting its name', async () => {
  const taken = 'A category with this name already exists.'
  const api = stubApi({
    ...asAdmin,
    'POST /api/categories': { status: 409, body: { code: 'CATEGORY_NAME_TAKEN', message: taken } },
  })
  const { user } = open('/admin/categories')
  const field = await screen.findByLabelText('New category')

  await user.click(screen.getByRole('button', { name: 'Add category' }))
  expect(await screen.findByText('Name is required')).toBeInTheDocument()
  await user.type(field, ' billing ')
  await user.click(screen.getByRole('button', { name: 'Add category' }))
  expect(await screen.findByText(taken)).toBeInTheDocument()

  const hardware = { code: 'CATEGORY_1', name: 'Hardware', active: true }
  api.set('POST /api/categories', { status: 201, body: hardware })
  api.set('GET /api/categories', { body: [...categories, hardware] })
  await user.clear(field)
  await user.type(field, 'Hardware')
  await user.click(screen.getByRole('button', { name: 'Add category' }))

  expect(await screen.findByText('Hardware was added.')).toBeInTheDocument()
  expect((await row('Hardware')).getByText('Active')).toBeInTheDocument()
  expect(api.lastBodySentTo('/api/categories')).toEqual({ name: 'Hardware' })
  expect(field).toHaveValue('')
})

test('an admin renames a category', async () => {
  const api = stubApi({ ...asAdmin, 'PATCH /api/categories/BILLING': { body: { ...billing, name: 'Payments' } } })
  const { user } = open('/admin/categories')

  await user.click((await row('Billing')).getByRole('button', { name: 'Rename' }))
  const field = screen.getByLabelText('New name for Billing')
  expect(field).toHaveFocus()
  await user.clear(field)
  await user.type(field, 'Payments')
  api.set('GET /api/categories', { body: withBilling({ name: 'Payments' }) })
  await user.click(screen.getByRole('button', { name: 'Save name' }))

  expect(await screen.findByText('Billing is now called Payments.')).toBeInTheDocument()
  expect(await screen.findByRole('listitem', { name: 'Payments' })).toBeInTheDocument()
  expect(api.bodySentTo('/api/categories/BILLING')).toEqual({ name: 'Payments' })
})

test('deactivating asks first, and a refusal is explained', async () => {
  const api = stubApi({
    ...asAdmin,
    'PATCH /api/categories/BILLING': { status: 409, body: { code: 'LAST_CATEGORY', message: 'It is the last one.' } },
  })
  const { user } = open('/admin/categories')

  await user.click((await row('Billing')).getByRole('button', { name: 'Deactivate' }))
  expect(api.bodySentTo('/api/categories/BILLING')).toBeUndefined()
  await user.click(screen.getByRole('button', { name: 'Yes, deactivate' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Billing was not changed. It is the last one.')

  api.set('PATCH /api/categories/BILLING', { body: { ...billing, active: false } })
  api.set('GET /api/categories', { body: withBilling({ active: false }) })
  await user.click((await row('Billing')).getByRole('button', { name: 'Deactivate' }))
  await user.click(screen.getByRole('button', { name: 'Yes, deactivate' }))
  expect(await screen.findByText('Billing was deactivated.')).toBeInTheDocument()

  await user.click(await (await row('Billing')).findByRole('button', { name: 'Activate' }))
  await waitFor(() => expect(api.lastBodySentTo('/api/categories/BILLING')).toEqual({ active: true }))
})

test('users cannot open the categories page', async () => {
  stubApi(asAlice)
  open('/admin/categories')

  expect(await heading('You do not have access to this page')).toBeInTheDocument()
})

test('new requests offer only active categories, and one that just went away is explained', async () => {
  const message = 'This category is not available. Choose another one.'
  const api = stubApi({
    ...asAlice,
    'GET /api/categories': { body: withBilling({ active: false }) },
    'POST /api/requests': { status: 400, body: { code: 'CATEGORY_UNAVAILABLE', message } },
  })
  const { user } = open('/requests/new')

  await user.type(await screen.findByLabelText('Title'), 'Broken')
  await user.type(screen.getByLabelText('Description'), 'It broke.')
  expect(optionsOf('Category')).toEqual(['Choose a category', 'Account', 'Other', 'Technical'])
  await user.selectOptions(screen.getByLabelText('Category'), 'Other')
  api.set('GET /api/categories', { body: categories.filter(({ code }) => code !== 'OTHER') })
  await user.click(screen.getByRole('button', { name: 'Create request' }))

  await waitFor(() => expect(screen.getByLabelText('Category')).toHaveAccessibleDescription(message))
  await waitFor(() => expect(optionsOf('Category')).not.toContain('Other'))
})

test('an edit keeps an inactive category, under its current name', async () => {
  stubApi({
    ...asAlice,
    'GET /api/categories': { body: withBilling({ name: 'Payments', active: false }) },
    'GET /api/requests/7': { body: request },
  })
  const { user } = open('/requests/7')

  expect(await screen.findByText('Payments')).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Edit' }))
  expect(await screen.findByLabelText('Category')).toHaveDisplayValue('Payments')
})

test('the list can still be filtered by an inactive category', async () => {
  stubApi({ ...asAdmin, 'GET /api/categories': { body: withBilling({ active: false }) } })
  open('/requests?category=BILLING')

  await waitFor(() => expect(screen.getByLabelText('Category')).toHaveDisplayValue('Billing (inactive)'))
})
