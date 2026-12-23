# Service Request Management System

A web application where users create and track service requests, and administrators manage requests and users.

> **Status:** all core features are complete, for both users and administrators.

## Technology

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, React Hook Form, Zod | Typed UI with consistent forms, loading and error handling |
| Backend | Java 21, Spring Boot, Spring Data JPA | Clear layers and built-in validation |
| Database | PostgreSQL with Flyway migrations | The data is relational, and PostgreSQL enforces integrity through foreign keys, unique constraints and transactions |
| Tests | JUnit 5, MockMvc, Testcontainers, Vitest, React Testing Library | Integration tests run against a real PostgreSQL |

## Structure

```
backend/    Spring Boot REST API
frontend/   React single-page application
docs/       Detailed documentation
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

## Documentation

| Document | Contents |
|---|---|
| [Architecture](docs/architecture.md) | Layers, packages, request flow and main decisions |
| [Database](docs/database.md) | Schema diagram, constraints, indexes and migrations |
| [API reference](docs/api.md) | Endpoints, parameters, examples and error codes |
| [Authentication and security](docs/security.md) | Sessions, roles, CSRF and deployment advice |
| [Business rules](docs/business-rules.md) | Status workflow, assumptions, known limitations and improvements |
| [Testing](docs/testing.md) | How to run the tests and what they cover |

In short:

- **Architecture:** a React app calls a Spring Boot REST API, which stores its data in PostgreSQL. The backend is grouped by feature, with controllers, services and repositories in each.
- **Authentication:** login creates a session in the database and an `HttpOnly` cookie. Passwords are stored as BCrypt hashes.
- **Authorization:** users see only their own requests. Admins see all requests, change statuses and manage users.
- **Accounts:** admins create them with a temporary password, which the user must change at the first login. There is no public registration.
- **Workflow:** `PENDING` → `IN_PROGRESS` → `RESOLVED`. A request can be cancelled until it is resolved.

## Tests

| Command | Folder | Runs |
|---|---|---|
| `.\mvnw test` | `backend/` | Unit tests |
| `.\mvnw verify` | `backend/` | Unit and integration tests (needs Docker) |
| `npm test` | `frontend/` | Frontend tests |
| `npm run lint` | `frontend/` | Linting |
