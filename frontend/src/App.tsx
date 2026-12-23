import { Route, Routes } from 'react-router'
import { GuestOnly, RequireAdmin, RequireLogin } from './auth/guards'
import { AppLayout } from './components/AppLayout'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { DashboardPage } from './pages/DashboardPage'
import { EditRequestPage } from './pages/EditRequestPage'
import { LoginPage } from './pages/LoginPage'
import { NewRequestPage } from './pages/NewRequestPage'
import { NewUserPage } from './pages/NewUserPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RequestDetailsPage } from './pages/RequestDetailsPage'
import { RequestListPage } from './pages/RequestListPage'
import { UsersPage } from './pages/UsersPage'

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<RequireLogin />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/requests" element={<RequestListPage />} />
          <Route path="/requests/new" element={<NewRequestPage />} />
          <Route path="/requests/:id" element={<RequestDetailsPage />} />
          <Route path="/requests/:id/edit" element={<EditRequestPage />} />
          <Route path="/account/password" element={<ChangePasswordPage />} />
          <Route path="/admin" element={<RequireAdmin />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="users/new" element={<NewUserPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
