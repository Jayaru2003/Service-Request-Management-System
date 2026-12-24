import type { User } from './useAuth'

/** Where to go after logging in: the page that asked for the login, if this user may open it. */
export function pageAfterLogin(user: User, from?: string): string {
  const home = user.role === 'ADMIN' ? '/admin' : '/'
  if (!from || from === '/') return home
  return from.startsWith('/admin') && user.role !== 'ADMIN' ? home : from
}
