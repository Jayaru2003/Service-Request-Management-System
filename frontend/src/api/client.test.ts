import { expect, test, vi } from 'vitest'
import { apiFetch } from './client'

test('exposes the API error code, message and field errors', async () => {
  const body = {
    code: 'VALIDATION_FAILED',
    message: 'Some fields are invalid.',
    fieldErrors: { title: 'Title is required' },
  }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body, { status: 400 })))

  await expect(apiFetch('/requests')).rejects.toMatchObject({ status: 400, ...body })
})

test('falls back to a friendly message when the error is not JSON', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad gateway', { status: 502 })))

  await expect(apiFetch('/requests')).rejects.toMatchObject({
    status: 502,
    message: 'Something went wrong. Please try again.',
  })
})

test('handles responses without a body', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))

  await expect(apiFetch('/auth/logout', { method: 'POST' })).resolves.toBeUndefined()
})
