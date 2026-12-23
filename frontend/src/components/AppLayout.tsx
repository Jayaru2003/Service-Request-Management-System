import { NavLink, Outlet } from 'react-router'
import { useCurrentUser, useLogout } from '../auth/useAuth'
import { Alert } from './Alert'
import { Button } from './Button'

const LINKS = {
  USER: [
    { to: '/', label: 'Dashboard' },
    { to: '/requests', label: 'My requests' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Dashboard' },
    { to: '/requests', label: 'Requests' },
    { to: '/admin/users', label: 'Users' },
  ],
}

/** The header, navigation and page area shown to logged-in users. */
export function AppLayout() {
  const { data: user } = useCurrentUser()
  const logout = useLogout()
  if (!user) return null

  return (
    <div className="min-h-screen bg-slate-50">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded-md focus:bg-white focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <span className="font-semibold text-indigo-700">Service Requests</span>
          <nav aria-label="Main" className="flex gap-1">
            {LINKS[user.role].map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to !== '/requests'}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 flex-wrap items-center gap-3">
            <span className="max-w-48 truncate text-sm text-slate-700">{user.name}</span>
            <NavLink to="/account/password" className="py-2 text-sm font-medium text-indigo-700 underline">
              Change password
            </NavLink>
            <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
              {logout.isPending ? 'Logging out…' : 'Log out'}
            </Button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 focus:outline-none">
        {logout.isError && (
          <div className="mb-6">
            <Alert>You are still logged in. {logout.error.message}</Alert>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  )
}
