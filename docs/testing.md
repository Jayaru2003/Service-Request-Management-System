# Testing

| Command | Folder | Runs |
|---|---|---|
| `.\mvnw test` | `backend/` | Unit tests |
| `.\mvnw verify` | `backend/` | Unit and integration tests (needs Docker) |
| `npm test` | `frontend/` | Frontend tests |
| `npm run lint` | `frontend/` | Linting |

Integration tests start a temporary PostgreSQL with Testcontainers. They never touch your development database.

`.github/workflows/ci.yml` runs every command above, and the frontend build, for each pull request and each push to `main` or `Dev`.

## What is covered

| Test | Checks |
|---|---|
| `ServiceRequestTest` | Every pair of statuses against the workflow |
| `AttachmentTypeTest` | Which files are accepted, by name and content |
| `LoginRateLimiterTest` | Counting, blocking and expiry of login attempts |
| `GlobalExceptionHandlerTest` | Error format, and that internal details are not exposed |
| `DatabaseIT` | Migrations, constraints, seed data, search indexes and simultaneous changes |
| `ApplicationIT` | Startup, health check, API document and unknown URLs |
| `AuthIT` | Login, password changes, temporary passwords, logout, expired sessions, roles, CSRF and the login limit |
| `PasswordResetIT` | Reset links: single use, expiry, cancelling, limits, and the same answer for unknown emails |
| `MailerIT` | Trying failed emails again, waiting longer each time, giving up, and never storing a secret |
| `RequestIT` | Ownership, inactive categories, editing, cancelling, status changes, comments, emails, history, outdated edits, CSV export, statistics, search, filters, sorting and pages |
| `AttachmentIT` | Uploading, viewing, downloading and removing files, ownership, status rules, and the limit under simultaneous uploads |
| `CategoryIT` | Admin-only changes, names, activation and the last category rule |
| `UserIT` | Admin-only access, creating users, password resets, role changes, deactivation and the last admin rule |
| `client.test.ts` | API errors, an unreachable server and the CSRF header |
| `App.test.tsx` | Login, logout, password changes and resets, temporary passwords, protected routes and ended sessions |
| `requests.test.tsx` | Dashboard, creating, editing, outdated edits, cancelling, comments, history, progress, the link back to the list, allowed actions, filters and pages |
| `attachments.test.tsx` | Adding and removing files, limits, and who sees which action |
| `categories.test.tsx` | Adding, renaming and deactivating categories, and inactive ones in forms and filters |
| `ThemeToggle.test.tsx` | Switching the theme and saving the choice |
| `admin.test.tsx` | Admin dashboard and charts, creating users, password resets, status changes, the CSV link, role changes, deactivation and losing the admin role |
| `accessibility.test.tsx` | Every screen against the axe rules, keyboard focus, and retrying a failed list |

Tests cannot see colours or layout. Those were checked in a real browser with axe at 320, 375, 768 and 1280 pixels, using very long names and titles. Dark mode was checked with axe at 320, 768 and 1280 pixels. Repeat that check after changing the layout.

Classes ending in `Test` are unit tests. Classes ending in `IT` are integration tests and run only with `verify`.

To run one integration test class:

```
.\mvnw verify "-Dit.test=RequestIT"
```
