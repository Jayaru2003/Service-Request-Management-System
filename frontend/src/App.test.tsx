import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from './App'

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
}

test('shows when the server is reachable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'UP' })))
  renderApp()
  expect(screen.getByText('Connecting to the server…')).toBeInTheDocument()
  expect(await screen.findByText('Connected to the server')).toBeInTheDocument()
})

test('shows a clear message when the server is down', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  renderApp()
  expect(await screen.findByText(/server is unavailable/)).toBeInTheDocument()
})
