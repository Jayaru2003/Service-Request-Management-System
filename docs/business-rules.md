# Business rules, assumptions and limitations

The backend enforces every rule here. The frontend may hide a button, but it is never the only check.

## Status workflow

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> IN_PROGRESS
    PENDING --> CANCELLED
    IN_PROGRESS --> RESOLVED
    IN_PROGRESS --> CANCELLED
    RESOLVED --> [*]
    CANCELLED --> [*]
```

| From | Allowed next status |
|---|---|
| `PENDING` | `IN_PROGRESS`, `CANCELLED` |
| `IN_PROGRESS` | `RESOLVED`, `CANCELLED` |
| `RESOLVED`, `CANCELLED` | None. These are final |

The rules live in `RequestStatus.canTransitionTo`, and `ServiceRequest.changeStatus` is the only way to change a status.

## Assumptions

The brief leaves these points open.

| Question | Decision |
|---|---|
| When can a user cancel? | While the request is `PENDING` or `IN_PROGRESS` |
| What does `DELETE` do? | It sets the status to `CANCELLED` and keeps the record |
| Can an admin edit a request's content? | Only their own. For other people's requests they change the status, so the owner's words stay as written |
| What does a user see for someone else's request? | 404, the same as a missing request |
| Where does the first admin come from? | Seed data. That admin then creates the other accounts |
| Who can create accounts? | Only admins. There is no public registration |
| Who knows a user's password? | Only the user. The admin's temporary password must be changed at the first login |
| What does managing users mean? | Creating accounts, resetting passwords, changing roles, and activating or deactivating accounts |
| Can admins lock everyone out? | No. The last active admin cannot be demoted or deactivated |

## Known limitations

- Login attempts are counted in memory, so the counts reset on restart and are not shared between servers.
- Search has no text index, so it would slow down on a very large table.
- The app sends no email. Admins pass on temporary passwords themselves, and a user who forgets their password must ask an admin.
- There is no history of who changed a status and when.
- If an edit form stays open while the same request is changed elsewhere, the last save wins. Only changes made at the same moment are rejected.

## Possible improvements

1. Status history for each request
2. GitHub Actions to run linting and tests on every pull request
3. Docker images for the backend and frontend
4. Dashboard statistics
5. Password reset by email and email notifications
6. A PostgreSQL trigram index for search
