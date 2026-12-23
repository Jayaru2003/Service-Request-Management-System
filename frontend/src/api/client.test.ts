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

test('reports an unreachable server', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

  await expect(apiFetch('/requests')).rejects.toMatchObject({
    status: 0,
    message: 'The server is unavailable. Please try again later.',
  })
})

test('sends the CSRF token with changes only', async () => {
  document.cookie = 'XSRF-TOKEN=abc'
  const fetchMock = vi.fn(async () => Response.json({}))
  vi.stubGlobal('fetch', fetchMock)

  await apiFetch('/requests')
  await apiFetch('/requests', { method: 'POST', body: '{}' })

  expect(fetchMock.mock.calls.map(csrfHeader)).toEqual([null, 'abc'])
})

test('retries once with the new token when the CSRF token was rejected', async () => {
  document.cookie = 'XSRF-TOKEN=old'
  const fetchMock = vi.fn(async () => {
    document.cookie = 'XSRF-TOKEN=new'
    return Response.json({ code: 'INVALID_CSRF_TOKEN' }, { status: 403 })
  })
  vi.stubGlobal('fetch', fetchMock)

  await expect(apiFetch('/requests', { method: 'POST' })).rejects.toMatchObject({ code: 'INVALID_CSRF_TOKEN' })

  expect(fetchMock.mock.calls.map(csrfHeader)).toEqual(['old', 'new'])
})

function csrfHeader(call: unknown[]) {
  return (call[1] as { headers: Headers }).headers.get('X-XSRF-TOKEN')
}
