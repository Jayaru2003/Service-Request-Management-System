# Architecture

```mermaid
flowchart LR
    browser["Browser<br/>React app"] -->|"/api"| proxy["Vite dev server<br/>port 5173"]
    proxy --> security["Security filters<br/>session, CSRF, roles"]
    subgraph backend["Spring Boot, port 8080"]
        security --> controller[Controller] --> service[Service] --> repository[Repository]
    end
    repository --> db[("PostgreSQL")]
```

In development the browser talks only to the Vite server, which forwards `/api` to the backend. Everything has one origin, so the session cookie works without CORS. The Docker setup does the same with nginx, which serves the built app and forwards `/api`.

## Backend

Code is grouped by feature, so everything about requests is in one package.

| Package | Contents |
|---|---|
| `auth` | Login, password changes and resets, sessions, login limit |
| `category` | The request categories, managed by admins |
| `mail` | Sends emails, and tries failed ones again |
| `request` | Service requests, status workflow, comments, edit history, search, CSV export, attached files |
| `user` | User accounts and user management |
| `common` | Error format, page format, text search |
| `config` | Security rules, seed data, OpenAPI, clock |

| Layer | Responsibility |
|---|---|
| Controller | HTTP only: reads and validates input, returns the response |
| Service | Permissions and transactions |
| Entity | Its own rules, such as status changes and when editing is allowed |
| Repository | Database queries |

Controllers accept and return records, never entities. A password hash therefore cannot reach a response by accident.

## What happens in a request

Example: an admin calls `PATCH /api/requests/5/status`.

1. The CSRF filter compares the header with the cookie.
2. `SessionAuthenticationFilter` hashes the session cookie, finds the session and loads the user with their current role.
3. `SecurityConfig` checks that the role is `ADMIN`.
4. The controller validates the body.
5. `RequestService` loads the request, and `ServiceRequest.changeStatus` checks the workflow.
6. The change is saved, together with an entry in the request's history. The `version` column rejects it if someone else changed the row at the same moment.
7. The owner gets an email. It is sent in the background after the change is saved, so a mail problem cannot undo or delay it. If it fails, it is stored and tried again.
8. If any step fails, `GlobalExceptionHandler` returns the [standard error format](api.md#errors).

## Frontend

| Folder | Contents |
|---|---|
| `api` | `apiFetch`, the only place that calls the backend |
| `auth` | Login state, protected routes, validation rules |
| `categories` | Category data, and the form and list for admins |
| `requests` | Request data, form, table, filters, files and status changes |
| `users` | User data and the user list for admins |
| `components` | Layout, form fields, buttons, messages, and the shared list, filter and confirmation parts |
| `pages` | One file per screen |

- **API client:** adds the CSRF header, and turns every failure into an `ApiError` with a message that is safe to show.
- **Login state:** the frontend asks `/api/auth/me` who is logged in. It stores no token and no role in the browser's storage.
- **Ended sessions:** if any request finds that the session has ended, the user goes to the login page and all loaded data is cleared.
- **Protected routes:** `RequireLogin` and `RequireAdmin` decide what to show. They are for convenience only, because the backend checks every request itself.
- **Temporary passwords:** `RequireLogin` shows only the "Choose your password" screen until the user has replaced it.
- **Forms:** React Hook Form with Zod rules that match the backend. Errors from the server appear next to their field.
- **List filters:** the search, filters and page number live in the address bar, so the Back button, reloading and shared links keep them.
- **Confirmation:** actions that cannot be undone, or that change what someone can access, ask first.
- **Role changes:** if the backend refuses a request because of the role, the frontend asks again who is logged in and updates the screen.
- **Look:** the shared colours are in `index.css`. Users get a light blue workspace and admins a dark blue one, so it is clear which one is open.
- **Dark mode:** `index.css` gives the shared colours other values under `data-theme="dark"`, so components use names such as `surface`, `heading` and `link` instead of white or black. A small script in `index.html` applies the saved choice, or the device's setting, before anything is drawn.
- **Keyboard focus:** opening a page moves focus to its heading. An action that removes its own button moves focus to the page content.
- **Fresh data:** after a change, or a rejected one, the affected requests are loaded again.

| Address | Screen |
|---|---|
| `/login` | Log in |
| `/` | Dashboard with counts by status and the latest requests. Admins are sent to `/admin` |
| `/forgot-password` | Ask for a password reset link |
| `/reset-password#token` | Choose a new password. Opened from the email |
| `/requests` | List with search, filters, sorting and pages. Admins see everyone's requests |
| `/requests/new` | Create a request, with files if needed. They are uploaded after the request is created, so a rejected file never loses the request |
| `/requests/:id` | Progress, details, files, comments and history, with the actions this person may take |
| `/requests/:id/edit` | Edit a pending request |
| `/account/password` | Change your own password |
| `/admin` | Admin dashboard with counts, the requests that have waited the longest, and charts |
| `/admin/categories` | Add, rename, activate and deactivate categories |
| `/admin/users` | Users, with search, filters, role changes, password resets and activation |
| `/admin/users/new` | Register a user with a temporary password |

## Main decisions

| Decision | Reason |
|---|---|
| Sessions in the database, not JWT | Logout and deactivation work immediately. See [security](security.md#why-sessions-instead-of-jwt) |
| Flyway owns the schema | Every change is versioned, and Hibernate only checks that the entities match |
| Rules in entities and services | They apply to every caller and can be tested without a browser |
| Integration tests on real PostgreSQL | Constraints, locking and queries behave as they do in production |
