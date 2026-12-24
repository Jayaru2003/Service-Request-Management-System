# Business rules and assumptions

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
| Must a cancellation or solution be explained? | No. Whoever cancels or resolves can leave a message. The owner and admins see it in the history, and the email to the owner includes it |
| Can an admin edit a request's content? | Only their own. For other people's requests they change the status, so the owner's words stay as written |
| Who can change the files of a request? | Only its owner. They can add files until the request is closed, because support often asks for a screenshot. They can remove files only while it is `PENDING`, so the files stay as the admin saw them |
| What does a user see for someone else's request? | 404, the same as a missing request |
| Where does the first admin come from? | Seed data. That admin then registers the other users |
| Who can register users? | Only admins, who also choose the role. There is no public registration, because this is an internal help desk and the organisation decides who has access |
| Who knows a user's password? | Only the user. The admin's temporary password must be changed at the first login |
| When is email sent? | For a password reset link, to all admins about a new request, to the owner when someone else changes the status, and about a comment to the owner or, when the owner wrote it, to all admins. Nobody is emailed about their own actions, and deactivated users get none |
| Can people comment on a closed request? | Yes. A closed request cannot be reopened, so this is how someone says that the problem is back |
| What if a request changed while its edit form was open? | The save is refused. The owner chooses between the newer version and their own |
| Who decides the categories? | Admins. They add, rename and deactivate them. A new name also applies to old requests |
| What happens to requests in a deactivated category? | They keep it, even when edited. It cannot be chosen again, and the last active category cannot be deactivated |
| What does managing users mean? | Creating accounts, resetting passwords, changing roles, and activating or deactivating accounts |
| Can admins lock everyone out? | No. The last active admin cannot be demoted or deactivated |

Known limitations are listed in the [README](../README.md#known-limitations).
