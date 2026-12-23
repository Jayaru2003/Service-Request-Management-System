# Service Request Management System

A web application where users create and track service requests, and administrators manage requests and users.

> **Status:** project setup, the database, the authentication API and the requests API are complete. User management and the screens are still to be built.

## Technology

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query | Typed UI with consistent loading and error handling |
| Backend | Java 21, Spring Boot, Spring Data JPA | Clear layers and built-in validation |
| Database | PostgreSQL with Flyway migrations | The data is relational, and PostgreSQL enforces integrity through foreign keys, unique constraints and transactions |
| Tests | JUnit 5, MockMvc, Testcontainers, Vitest, React Testing Library | Integration tests run against a real PostgreSQL |

## Structure

```
backend/    Spring Boot REST API
frontend/   React single-page application
```

## Setup

You need Java 21, Node.js 22.12 or later, and Docker.

1. Copy `.env.example` to `.env`, change `POSTGRES_PASSWORD` and set `ADMIN_PASSWORD`. Docker Compose and the backend both read this file.
2. Start the database:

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

## Environment variables

| Variable | Purpose |
|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database name and credentials |
| `DB_HOST`, `DB_PORT` | Database address |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Optional. Override the `POSTGRES_*` values for a hosted database |
| `DB_SSLMODE` | Optional. Use `require` for a hosted database |
| `SERVER_PORT` | Backend port |
| `SESSION_TTL` | Optional. How long a login lasts, for example `12h` (the default) |
| `SESSION_COOKIE_SECURE` | Optional. Set to `true` wherever the app is served over HTTPS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin, created at startup. Skipped while the password is blank |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Optional. A demo user with one request in each status |

Seeding never changes an account that already exists, so editing these values later does not reset a password.

### Using Supabase

Set `DB_HOST` to your Supabase host and fill in the optional `DB_*` values in `.env`. Docker is then needed only for the integration tests. Supabase's direct host needs IPv6. On an IPv4-only network, use the session pooler host and user shown in the Supabase dashboard.

If you change `SERVER_PORT`, set `API_PROXY_TARGET` (for example `http://localhost:9090`) in the terminal that runs the frontend.

## Database

Flyway builds the schema from `backend/src/main/resources/db/migration`. Hibernate only validates it.

```mermaid
erDiagram
    users ||--o{ sessions : "logs in with"
    users ||--o{ service_requests : owns
    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        boolean active
        timestamptz created_at
        timestamptz updated_at
    }
    sessions {
        bigint id PK
        varchar token_hash UK
        bigint user_id FK
        timestamptz expires_at
    }
    service_requests {
        bigint id PK
        varchar title
        varchar description
        varchar category
        varchar priority
        varchar status
        bigint user_id FK
        bigint version
        timestamptz created_at
        timestamptz updated_at
    }
```

| Rule | How it is enforced |
|---|---|
| One account per email | Unique constraint, and a check that emails are lowercase |
| Only known values | Checks on `role` (`USER`, `ADMIN`), `category` (`TECHNICAL`, `BILLING`, `ACCOUNT`, `OTHER`), `priority` (`LOW`, `MEDIUM`, `HIGH`) and `status` |
| Every request has an owner | Foreign key. A user who owns requests cannot be deleted |
| Simultaneous changes do not overwrite each other | `version` column (optimistic locking) |
| Fast request lists | Indexes on `(user_id, created_at)` and `(status, created_at)` |

### Status workflow

| From | Allowed next status |
|---|---|
| `PENDING` | `IN_PROGRESS`, `CANCELLED` |
| `IN_PROGRESS` | `RESOLVED`, `CANCELLED` |
| `RESOLVED`, `CANCELLED` | None. These are final |

## Authentication and authorization

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a `USER` account. Does not log in |
| POST | `/api/auth/login` | Public | Log in and receive the session cookie |
| POST | `/api/auth/logout` | Public | Delete the session and clear the cookie |
| GET | `/api/auth/me` | Logged in | The current user |

- **Sessions:** login creates a random token in an `HttpOnly`, `SameSite=Lax` cookie. The database stores only its SHA-256 hash. Logout deletes the session, so an old cookie stops working at once.
- **Passwords:** stored as BCrypt hashes. BCrypt limits a password to 72 bytes.
- **Roles:** read from the database on every request, never from the client. A role sent at registration is ignored, and deactivating a user takes effect immediately.
- **Default rule:** every endpoint needs a login unless it is listed as public in `SecurityConfig`. `/api/users` needs the `ADMIN` role.
- **CSRF:** every POST, PUT, PATCH and DELETE must copy the `XSRF-TOKEN` cookie into an `X-XSRF-TOKEN` header. Any GET response sets the cookie. Swagger UI does this for you.
- **Login limit:** after 5 failed attempts for the same email from the same address, login is blocked until 15 minutes after the first one. Counts are kept in memory, so they reset on restart and are not shared between servers.

| Status | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHENTICATED` | Not logged in, or the session ended |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password. The response does not say which |
| 403 | `FORBIDDEN` | Logged in, but the role is not allowed |
| 403 | `INVALID_CSRF_TOKEN` | The CSRF header is missing or wrong |
| 403 | `ACCOUNT_DISABLED` | Correct password, but the account is deactivated |
| 409 | `EMAIL_TAKEN` | The email is already registered |
| 429 | `TOO_MANY_ATTEMPTS` | Login limit reached |

## Requests API

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/requests` | Logged in | List requests. Admins get all of them, users only their own |
| POST | `/api/requests` | Logged in | Create a request. It always starts as `PENDING` |
| GET | `/api/requests/{id}` | Owner or admin | Request details |
| PUT | `/api/requests/{id}` | Owner | Replace the title, description, category and priority |
| DELETE | `/api/requests/{id}` | Owner or admin | Cancel the request |
| PATCH | `/api/requests/{id}/status` | Admin | Move the request to its next status |

- **Editing:** only the owner can edit, and only while the request is `PENDING`. Admins change the status, not the content.
- **Cancelling:** allowed while the request is `PENDING` or `IN_PROGRESS`. It sets the status to `CANCELLED` and keeps the record.
- **Other people's requests:** return 404, the same as a missing request, so ids do not reveal what exists.

### Search, filters, sorting and pagination

Example: `GET /api/requests?page=1&limit=10&search=payment&status=PENDING`

| Parameter | Values | Default |
|---|---|---|
| `page` | From 1 | 1 |
| `limit` | 1 to 100 | 10 |
| `search` | Text in the title or description, ignoring case | None |
| `status`, `category`, `priority` | One value each. Filters are combined | None |
| `sort` | `createdAt`, `updatedAt`, `priority` (by importance) | `createdAt` |
| `order` | `asc`, `desc` | `desc` |

```json
{ "items": [], "page": 1, "limit": 10, "totalItems": 0, "totalPages": 0 }
```

Search scans the matching rows without a text index. That is fast enough at this size, and a PostgreSQL trigram index would be the next step for a large table.

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A field or list parameter is invalid. See `fieldErrors` |
| 403 | `FORBIDDEN` | A user tried to set a status, or an admin tried to edit someone else's request |
| 404 | `NOT_FOUND` | The request does not exist or belongs to someone else |
| 409 | `REQUEST_NOT_EDITABLE` | The request is no longer `PENDING` |
| 409 | `INVALID_STATUS_TRANSITION` | The workflow does not allow this change |
| 409 | `CONCURRENT_UPDATE` | Someone else changed the request at the same moment |

## Tests

| Command | Folder | Runs |
|---|---|---|
| `.\mvnw test` | `backend/` | Unit tests |
| `.\mvnw verify` | `backend/` | Unit and integration tests (needs Docker) |
| `npm test` | `frontend/` | Frontend tests |
| `npm run lint` | `frontend/` | Linting |

## API errors

Every error has the same shape. `fieldErrors` appears only for validation failures.

```json
{
  "timestamp": "2026-01-01T10:00:00Z",
  "status": 400,
  "code": "VALIDATION_FAILED",
  "message": "Some fields are invalid.",
  "path": "/api/requests",
  "fieldErrors": { "title": "Title is required" }
}
```
