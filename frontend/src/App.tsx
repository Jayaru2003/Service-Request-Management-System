import { Route, Routes } from 'react-router'
import { GuestOnly, RequireAdmin, RequireLogin } from './auth/guards'
import { AppLayout } from './components/AppLayout'
import { AdminDashboardPage } from './pages/AdminDashboardPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { DashboardPage } from './pages/DashboardPage'
import { EditRequestPage } from './pages/EditRequestPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { LoginPage } from './pages/LoginPage'
import { NewRequestPage } from './pages/NewRequestPage'
import { NewUserPage } from './pages/NewUserPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RequestDetailsPage } from './pages/RequestDetailsPage'
import { RequestListPage } from './pages/RequestListPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { UsersPage } from './pages/UsersPage'

export default function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      {/* Works for everyone, because someone else may be logged in where the email is opened. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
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
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="users/new" element={<NewUserPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
