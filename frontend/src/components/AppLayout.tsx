import { NavLink, Outlet } from 'react-router'
import { useCurrentUser, useLogout } from '../auth/useAuth'
import { Alert } from './Alert'
import { Avatar } from './Avatar'
import { Brand } from './Brand'
import { Icon, type IconName } from './Icon'

const LINKS: Record<'USER' | 'ADMIN', { to: string; label: string; icon: IconName }[]> = {
  USER: [
    { to: '/', label: 'Dashboard', icon: 'home' },
    { to: '/requests', label: 'My requests', icon: 'ticket' },
  ],
  ADMIN: [
    { to: '/admin', label: 'Dashboard', icon: 'home' },
    { to: '/requests', label: 'Requests', icon: 'ticket' },
    { to: '/admin/users', label: 'Users', icon: 'users' },
  ],
}

/** Each role has its own colours, so admins can tell at a glance which workspace they are in. */
const COLORS = {
  USER: { bar: 'bg-mist text-ink', hover: 'hover:bg-white/50', active: 'bg-white text-brand-700' },
  ADMIN: { bar: 'bg-ink text-white', hover: 'hover:bg-white/10', active: 'bg-sun text-ink' },
}

const ITEM =
  'flex min-h-11 items-center gap-2 rounded-xl px-2.5 text-sm font-semibold whitespace-nowrap transition-colors sm:gap-3 sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current disabled:opacity-60'

/** The navigation and page area shown to logged-in users. A side bar on wide screens, and a top bar on others. */
export function AppLayout() {
  const { data: user } = useCurrentUser()
  const logout = useLogout()
  if (!user) return null

  const colors = COLORS[user.role]
  const itemClass = ({ isActive }: { isActive: boolean }) => `${ITEM} ${isActive ? colors.active : colors.hover}`

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <header
        className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-8 lg:overflow-y-auto lg:p-5 ${colors.bar}`}
      >
        <Brand />
        <nav aria-label="Main" className="order-last flex w-full gap-1 overflow-x-auto p-1 lg:order-none lg:flex-col">
          {LINKS[user.role].map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to !== '/requests'} className={itemClass}>
              <Icon name={link.icon} />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:mt-auto lg:ml-0 lg:flex-col lg:items-stretch lg:p-1">
          <div className="hidden min-w-0 items-center gap-3 px-3 pb-3 sm:flex sm:max-w-48 sm:pb-0 lg:max-w-none lg:pb-3">
            <Avatar name={user.name} />
            <span className="truncate text-sm font-semibold">{user.name}</span>
          </div>
          <NavLink to="/account/password" className={itemClass}>
            <Icon name="key" />
            <span className="sr-only sm:not-sr-only">Change password</span>
          </NavLink>
          <button
            type="button"
            className={`${ITEM} cursor-pointer ${colors.hover}`}
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <Icon name="logout" />
            <span className="sr-only sm:not-sr-only">{logout.isPending ? 'Logging out…' : 'Log out'}</span>
          </button>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="min-w-0 px-4 py-6 focus:outline-none sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          {logout.isError && (
            <div className="mb-6">
              <Alert>You are still logged in. {logout.error.message}</Alert>
            </div>
          )}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
