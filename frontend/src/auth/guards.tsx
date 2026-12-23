import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadError, Loading } from '../components/LoadState'
import { ForbiddenPage } from '../pages/ForbiddenPage'
import { pageAfterLogin } from './redirect'
import { useCurrentUser, type User } from './useAuth'

// These only decide what to show. The backend checks every request itself.

/** Sends visitors to the login page, and brings them back afterwards. */
export function RequireLogin() {
  const location = useLocation()
  return (
    <WithUser>
      {(user) =>
        user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
      }
    </WithUser>
  )
}

export function RequireAdmin() {
  return <WithUser>{(user) => (user?.role === 'ADMIN' ? <Outlet /> : <ForbiddenPage />)}</WithUser>
}

/** Login and registration. Also moves the user on as soon as they have logged in. */
export function GuestOnly() {
  const from = (useLocation().state as { from?: string } | null)?.from
  return (
    <WithUser>{(user) => (user ? <Navigate to={pageAfterLogin(user, from)} replace /> : <Outlet />)}</WithUser>
  )
}

function WithUser({ children }: { children: (user: User | null) => ReactNode }) {
  const { data: user, error, refetch, isFetching } = useCurrentUser()

  if (user !== undefined) return children(user)
  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
        <LoadError error={error} onRetry={() => refetch()} isRetrying={isFetching} />
      </main>
    )
  }
  return <Loading />
}
