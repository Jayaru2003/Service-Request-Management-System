# Service Request Management System

A web application where users create and track service requests, and administrators manage requests and users.

> **Status:** project setup is complete. Authentication, requests and user management are still to be built.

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

1. Copy `.env.example` to `.env` and change `POSTGRES_PASSWORD`. Docker Compose and the backend both read this file.
2. Start the database:

   ```
   docker compose up -d
   ```

3. Start the backend from `backend/` (use `./mvnw` on macOS or Linux):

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
