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

In development the browser talks only to the Vite server, which forwards `/api` to the backend. Everything has one origin, so the session cookie works without CORS. A deployment should do the same with a reverse proxy.

## Backend

Code is grouped by feature, so everything about requests is in one package.

| Package | Contents |
|---|---|
| `auth` | Registration, login, sessions, login limit |
| `request` | Service requests, status workflow, search |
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
6. The change is saved. The `version` column rejects it if someone else changed the row at the same moment.
7. If any step fails, `GlobalExceptionHandler` returns the [standard error format](api.md#errors).

## Frontend

The frontend is at an early stage. It has an API client that turns failed responses into typed errors, TanStack Query for loading and error states, and a start page that checks the server. The screens are still to be built.

## Main decisions

| Decision | Reason |
|---|---|
| Sessions in the database, not JWT | Logout and deactivation work immediately. See [security](security.md#why-sessions-instead-of-jwt) |
| Flyway owns the schema | Every change is versioned, and Hibernate only checks that the entities match |
| Rules in entities and services | They apply to every caller and can be tested without a browser |
| Integration tests on real PostgreSQL | Constraints, locking and queries behave as they do in production |
