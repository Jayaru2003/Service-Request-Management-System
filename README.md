# Service Request Management System

A web application where users create and track service requests, and administrators manage requests and users.

**Contents:** [Demo](#demo) · [Overview](#overview) · [Technology](#technology) · [Architecture](#architecture) · [Database](#database) · [Authentication and authorization](#authentication-and-authorization) · [API](#api) · [Setup](#setup) · [Environment variables](#environment-variables) · [Tests](#tests) · [Business rules and assumptions](#business-rules-and-assumptions) · [Known limitations](#known-limitations) · [Future improvements](#future-improvements)

## Demo

[![Download the demo video](demo/preview.png)](demo/service-request-demo.mp4?raw=true)

The video follows one request from start to finish, as a user and as an administrator. It is under 6 minutes long, with narration and captions.

The file is about 20 MB, which is too large for GitHub to play in the browser. To watch it:

1. [Download the demo video](demo/service-request-demo.mp4?raw=true).
2. Open `service-request-demo.mp4` from your downloads folder in any video player.

If you have cloned the repository, open `demo/service-request-demo.mp4` instead.

## Overview

People need one place to ask for help, and to see what happened to their request. The people who help them need to see what is waiting.

| Users can | Administrators can |
|---|---|
| Create a request with a category and a priority | See every request, and which ones have waited the longest |
| Follow its status, and search and filter their own requests | Search, filter, sort and page through all requests |
| Attach screenshots and documents, and edit the request while it is pending | Move a request to its next status with an optional message |
| Comment on the request, and read the answers | Comment on every request, and get an email about new ones |
| Cancel it until it is resolved, with an optional message | Download the filtered list as a CSV file |
| Get an email when an admin comments or changes the status | Register users, change roles, reset passwords and deactivate accounts |
| | Add, rename and deactivate the request categories |

The project has three objectives:

- **Rules that cannot be bypassed:** the backend enforces every permission and status change. The frontend only decides what to show.
- **Data that stays correct:** database constraints protect it, even when two people change something at the same moment.
- **Code that is easy to follow:** it is grouped by feature, and its important rules are tested.

> **Different from the brief:** admins register users, and there is no public registration. This suits an internal help desk, where the organisation decides who has access.

How a user is registered:

1. An admin opens **Users → Create user**, and enters the name, email, role and a temporary password. The app can generate the password.
2. The admin gives the login details to the user privately.
3. The user logs in, and must choose their own password before anything else opens.

## Technology

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, React Hook Form, Zod | Typed UI with consistent forms, loading and error handling |
| Backend | Java 21, Spring Boot, Spring Data JPA | Clear layers and built-in validation |
| Database | PostgreSQL with Flyway migrations | The data is relational, and PostgreSQL enforces integrity through foreign keys, unique constraints and transactions |
| Tests | JUnit 5, MockMvc, Testcontainers, Vitest, React Testing Library | Integration tests run against a real PostgreSQL |

## Architecture

```mermaid
flowchart LR
    browser["React app"] -->|"/api"| security["Security filters"]
    security --> controller[Controllers] --> service[Services] --> repository[Repositories]
    repository --> db[("PostgreSQL")]
```

```
backend/    Spring Boot REST API, grouped by feature
frontend/   React single-page application
docs/       Detailed documentation
```

Controllers handle HTTP, services handle permissions and transactions, and entities protect their own rules, such as status changes. The browser uses one address for the app and the API, so the session cookie works without CORS.

More: [Architecture](docs/architecture.md)

## Database

| Table | Contents | Belongs to |
|---|---|---|
| `users` | Name, email, password hash, role and whether the account is active | |
| `sessions` | Hashed login token and expiry time | One user |
| `password_reset_tokens` | Hashed reset token and expiry time | One user |
| `categories` | Code, name and whether it can be chosen | |
| `service_requests` | Title, description, category, priority, status and dates | One user |
| `request_status_changes` | Old and new status, an optional message, who changed it and when | One request |
| `request_edits` | Old and new value of a changed field or file, who changed it and when | One request |
| `request_comments` | Text, author and date | One request |
| `request_attachments` | File name, type, size and content | One request |
| `pending_emails` | Emails that could not be sent yet | |

Foreign keys, unique constraints and checks reject invalid data. Indexes support listing requests by owner and by status, and searching their text. Flyway creates and updates the tables.

More: [Database](docs/database.md)

## Authentication and authorization

- **Registration:** only an admin can create an account, through `POST /api/users`. The backend refuses everyone else.
- **Login:** creates a session in the database and an `HttpOnly` cookie. Logging out deletes the session, so it ends at once.
- **Passwords:** stored only as BCrypt hashes. After 5 failed attempts, login is blocked for up to 15 minutes.
- **Forgotten passwords:** an emailed link sets a new one. It works once, for 30 minutes.
- **Roles:** `USER` or `ADMIN`, read from the database on every request and never taken from the client.
- **Ownership:** users get a 404 for requests that belong to someone else, so nobody can find out which ones exist.
- **CSRF:** every request that changes something needs a matching token.

More: [Authentication and security](docs/security.md)

## API

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/api/auth/login` | Log in | Public |
| POST | `/api/auth/logout` | Log out | Public |
| GET | `/api/auth/me` | The current user | Logged in |
| POST | `/api/auth/password` | Change your own password | Logged in |
| POST | `/api/auth/password-reset` | Ask for a password reset link | Public |
| POST | `/api/auth/password-reset/confirm` | Choose a new password with the link | Public |
| GET, POST | `/api/requests` | List or create requests | Logged in |
| GET | `/api/requests/{id}` | Request details | Owner or admin |
| GET | `/api/requests/{id}/history` | Status changes of a request | Owner or admin |
| GET | `/api/requests/{id}/edits` | Changed fields and files of a request | Owner or admin |
| GET, POST | `/api/requests/{id}/comments` | List or add comments | Owner or admin |
| GET | `/api/requests/{id}/attachments` | Files of a request | Owner or admin |
| POST | `/api/requests/{id}/attachments` | Attach a file | Owner |
| GET | `/api/requests/{id}/attachments/{fileId}` | Download a file, or view it with `?view=true` | Owner or admin |
| DELETE | `/api/requests/{id}/attachments/{fileId}` | Remove a file from a pending request | Owner |
| GET | `/api/requests/statistics` | Counts for the dashboard charts | Admin |
| GET | `/api/requests/export` | Download requests as a CSV file | Admin |
| PUT | `/api/requests/{id}` | Edit a pending request | Owner |
| DELETE | `/api/requests/{id}` | Cancel a request | Owner or admin |
| PATCH | `/api/requests/{id}/status` | Change the status | Admin |
| GET | `/api/categories` | The request categories | Logged in |
| POST | `/api/categories` | Create a category | Admin |
| PATCH | `/api/categories/{code}` | Rename, activate or deactivate a category | Admin |
| GET, POST | `/api/users` | List or register users | Admin |
| PATCH | `/api/users/{id}` | Change a role, or activate or deactivate | Admin |
| PUT | `/api/users/{id}/password` | Reset a password | Admin |

While the backend runs, you can read and try every endpoint in Swagger UI at http://localhost:8080/api/docs.

More: [API reference](docs/api.md), with parameters, examples and error codes

## Setup

You need Java 21, Node.js 22.13 or later, and Docker. Maven is not needed, because the project includes it. If `java -version` does not show 21, point `JAVA_HOME` to your Java 21 folder first. For example, in PowerShell:

```
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
```

1. Copy `.env.example` to `.env`, change `POSTGRES_PASSWORD` and set `ADMIN_PASSWORD`. Set `DEMO_USER_PASSWORD` too if you want a demo user with sample requests. Docker Compose and the backend both read this file.
2. Start the database, and a test inbox that catches all emails:

   ```
   docker compose up -d
   ```

3. Start the backend from `backend/` (use `./mvnw` on macOS or Linux). The first start creates the tables and the seed accounts:

   ```
   .\mvnw spring-boot:run
   ```

4. Start the frontend from `frontend/`:

   ```
   npm install
   npm run dev
   ```

| Address | Purpose |
|---|---|
| http://localhost:5173 | Application |
| http://localhost:8080/api/docs | Swagger UI |
| http://localhost:8080/api/health | Health check |
| http://localhost:8025 | Emails sent in development (Mailpit) |

### Running everything in Docker

Instead of steps 2 to 4, this builds and starts the database, test inbox, backend and frontend together. Java and Node.js are not needed:

```
docker compose --profile app up --build
```

Open http://localhost:3000. Swagger UI is then at http://localhost:3000/api/docs, because port 8080 is not published. This always uses the database in Docker, so the `DB_*` values are ignored, apart from `DB_PORT`.

## Environment variables

| Variable | Purpose |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database name and credentials |
| `DB_HOST`, `DB_PORT` | Database address |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Optional. Override the `POSTGRES_*` values for a hosted database |
| `DB_SSLMODE` | Optional. Use `require` for a hosted database |
| `SERVER_PORT` | Backend port |
| `APP_PORT` | Optional. Port of the app when everything runs in Docker (default `3000`) |
| `SESSION_TTL` | Optional. How long a login lasts, for example `12h` (the default) |
| `SESSION_COOKIE_SECURE` | Optional. Set to `true` wherever the app is served over HTTPS |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` | Optional. Your SMTP provider. Without them, emails go to the local test inbox |
| `MAIL_STARTTLS_REQUIRED` | Optional. Set to `true` with a real provider, so the password is never sent unencrypted |
| `MAIL_FROM` | Optional. Sender address, which your provider must allow |
| `APP_URL` | Optional. Public address of the app, used for links in emails |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin, created at startup. Skipped while the password is blank |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Optional. A demo user with one request in each status |

Seeding never changes an account that already exists, so editing these values later does not reset a password.

### Using Supabase

Set `DB_HOST` to your Supabase host and fill in the optional `DB_*` values in `.env`. Docker is then needed only for the integration tests. Supabase's direct host needs IPv6. On an IPv4-only network, use the session pooler host and user shown in the Supabase dashboard.

If you change `SERVER_PORT`, set `API_PROXY_TARGET` (for example `http://localhost:9090`) in the terminal that runs the frontend.

## Tests

| Command | Folder | Runs |
|---|---|---|
| `.\mvnw test` | `backend/` | Unit tests |
| `.\mvnw verify` | `backend/` | Unit and integration tests (needs Docker) |
| `npm test` | `frontend/` | Frontend tests |
| `npm run lint` | `frontend/` | Linting |

They cover the status workflow, permissions, login, validation, error cases and accessibility. Integration tests use their own temporary PostgreSQL, never your development database.

GitHub Actions runs all of this for every pull request and every push to `main` or `Dev`.

More: [Testing](docs/testing.md)

## Business rules and assumptions

`PENDING` → `IN_PROGRESS` → `RESOLVED`. A request can be cancelled until it is resolved. `RESOLVED` and `CANCELLED` are final.

These are the main decisions where the brief leaves room:

- Users can cancel a request while it is `PENDING` or `IN_PROGRESS`.
- Requests are cancelled, and users and categories are deactivated. None of them is ever deleted.
- Admins change the status of other people's requests, never their content.
- Owners can add files until the request is closed, but remove them only while it is `PENDING`.
- Only admins register users, and they choose the role. Nobody can register themselves.
- The first admin comes from `.env`, and the last active admin cannot be removed.

More: [Business rules and assumptions](docs/business-rules.md)

## Known limitations

- Login attempts are counted in memory, so the counts reset on restart and are not shared between servers.
- Admins pass on temporary passwords themselves. The app never emails a password.
- An email that cannot be sent is tried again for about 15 hours, then given up. A reset link is not tried again, because it is never stored. The user can ask for a new one.
- Every active admin gets an email about every new request. This cannot be switched off.
- Status changes made before the history feature was added were not recorded. The request says so.
- Edits made before the edit history was added were not recorded.
- The CSV file is built in memory, which suits thousands of requests but not millions.
- Attached files are checked for type and size, but not scanned for viruses. They are stored in the database, which suits small files.
- Comments cannot be edited or deleted.

## Future improvements

- Invite new users by email with a link to choose their password, so admins never handle one.
- Offer two-factor login, at least for admins.
- Keep the login attempt counts in Redis or the database, so the limit works across several servers.
- Set target times by priority, and highlight overdue requests.
- Let people choose which emails they get.
- Store attached files in object storage such as S3, and scan them for viruses.
- Stream the CSV export, so its size is not limited by memory.
- Deploy to the cloud from the CI workflow, with monitoring and automatic database backups.
- Add end-to-end tests that drive the whole system in a real browser.
