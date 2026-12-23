import { screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { open, stubApi } from '../test/app'

afterEach(() => {
  delete document.documentElement.dataset.theme
  localStorage.clear()
})

test('the theme can be switched, and the choice is saved', async () => {
  stubApi({})
  const { user } = open('/login')

  await user.click(await screen.findByRole('button', { name: 'Dark mode' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')

  await user.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('theme')).toBe('light')
})

test('the button follows the theme that index.html applied', async () => {
  document.documentElement.dataset.theme = 'dark'
  stubApi({})
  open('/login')

  expect(await screen.findByRole('button', { name: 'Light mode' })).toBeInTheDocument()
})
