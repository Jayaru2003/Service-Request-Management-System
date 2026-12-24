# Database

PostgreSQL 17. The data is relational: every session and request belongs to a user. PostgreSQL enforces those links itself, so a bug in the application cannot leave a request without an owner.

Flyway builds the schema from `backend/src/main/resources/db/migration`. Hibernate only validates it.

```mermaid
erDiagram
    users ||--o{ sessions : "logs in with"
    users ||--o| password_reset_tokens : "resets with"
    users ||--o{ service_requests : owns
    categories ||--o{ service_requests : groups
    service_requests ||--o{ request_status_changes : "changes status in"
    users ||--o{ request_status_changes : makes
    service_requests ||--o{ request_edits : "is edited in"
    users ||--o{ request_edits : makes
    service_requests ||--o{ request_comments : has
    users ||--o{ request_comments : writes
    service_requests ||--o{ request_attachments : has
    users {
        bigint id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar role
        boolean active
        boolean must_change_password
        timestamptz created_at
        timestamptz updated_at
    }
    sessions {
        bigint id PK
        varchar token_hash UK
        bigint user_id FK
        timestamptz expires_at
    }
    password_reset_tokens {
        bigint user_id PK, FK
        varchar token_hash UK
        timestamptz expires_at
    }
    categories {
        varchar code PK
        varchar name UK
        boolean active
    }
    service_requests {
        bigint id PK
        varchar title
        varchar description
        varchar category FK
        varchar priority
        varchar status
        bigint user_id FK
        integer revision
        bigint version
        timestamptz created_at
        timestamptz updated_at
    }
    request_status_changes {
        bigint id PK
        bigint request_id FK
        varchar from_status
        varchar to_status
        bigint changed_by FK
        timestamptz changed_at
        varchar message
    }
    request_edits {
        bigint id PK
        bigint request_id FK
        varchar field
        varchar old_value
        varchar new_value
        bigint changed_by FK
        timestamptz changed_at
    }
    request_comments {
        bigint id PK
        bigint request_id FK
        bigint author_id FK
        varchar text
        timestamptz created_at
    }
    pending_emails {
        bigint id PK
        varchar recipient
        varchar subject
        varchar text
        integer failed_attempts
        timestamptz next_attempt_at
    }
    request_attachments {
        bigint id PK
        bigint request_id FK
        varchar name
        varchar content_type
        bigint size
        bytea content
        timestamptz created_at
    }
```

| Rule | How it is enforced |
|---|---|
| One account per email | Unique constraint, and a check that emails are lowercase |
| Only known values | Checks on `role` (`USER`, `ADMIN`), `priority` (`LOW`, `MEDIUM`, `HIGH`) and `status` |
| Every request has a known category | Foreign key to `categories` |
| One category per name | Unique index on the lowercase name |
| Every request has an owner | Foreign key. A user who owns requests cannot be deleted |
| Simultaneous changes do not overwrite each other | `version` column (optimistic locking) |
| Fast request lists | Indexes on `(user_id, created_at)` and `(status, created_at)` |
| Fast search | Trigram indexes on the lowercase title and description |

## Design choices

- **Enums are text with a check constraint.** They are readable in any SQL client, and adding a value is a small migration.
- **Categories are rows, not an enum.** Admins change them without a release. Requests and the edit history store the `code`, which never changes, so a new name applies everywhere. The first four have readable codes, and later ones are numbered, such as `CATEGORY_1`.
- **Priority is ranked in the query.** Sorting the text would give `HIGH`, `LOW`, `MEDIUM`, so the entity calculates a rank for sorting.
- **Requests are cancelled, not deleted.** The record stays for reference.
- **Users are deactivated, not deleted.** Deleting a user is blocked while they own requests. Their sessions would be removed with them.
- **Categories are deactivated, not deleted.** Old requests and the edit history still need their names.
- **Status changes and edits are only added.** Each one is saved in the same transaction as the change itself, so the two cannot disagree.
- **`revision` is separate from `version`.** `version` changes with every update and stops simultaneous ones. `revision` counts only the owner's edits, so a change by an admin does not make an open edit form outdated.
- **Failed emails are kept until they are sent.** The row is then deleted. Reset links are never stored, because the database must not contain a working token.
- **Files are stored in the database.** They are saved, backed up and removed together with their request, and need no extra storage service. With at most 5 files of 5 MB per request this stays manageable. Lists never load the content. For many or larger files, object storage would be the better choice.
- **Search needs the `pg_trgm` extension.** The migration creates it, so the database user must be allowed to create extensions. The owner of the database is.
- **Timestamps use `TIMESTAMPTZ`**, and the API returns them in UTC.

## Changing the schema

Add a new file such as `V14__add_due_date.sql` to `backend/src/main/resources/db/migration`. It runs at the next start. Never edit a migration that has already run, because Flyway compares checksums and refuses to start.

## Seed data

At startup the backend creates the first admin, and an optional demo user with one request in each status. The values come from `.env` (see [Environment variables](../README.md#environment-variables)). Existing accounts are never changed.
