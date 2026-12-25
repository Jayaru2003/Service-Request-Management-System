# API reference

All endpoints start with `/api` and use JSON, except uploading and downloading files. Swagger UI at http://localhost:8080/api/docs lists every field and can send requests.

## Trying it out

In Swagger UI, call `POST /api/auth/login` first. The browser keeps the session cookie, and Swagger adds the CSRF header.

With curl, get a CSRF cookie, log in, and then send both cookies and the header. Run this in Bash:

```bash
API=http://localhost:8080/api
curl -s -c cookies.txt $API/health
TOKEN=$(awk '/XSRF-TOKEN/ {print $7}' cookies.txt)

curl -b cookies.txt -c cookies.txt -H "X-XSRF-TOKEN: $TOKEN" -H "Content-Type: application/json" \
  -d '{"email":"demo@example.com","password":"YOUR_PASSWORD"}' $API/auth/login

curl -b cookies.txt -H "X-XSRF-TOKEN: $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Broken laptop","description":"It will not start.","category":"TECHNICAL","priority":"HIGH"}' \
  $API/requests
```

`cookies.txt` contains your login, so delete it afterwards.

## Errors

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

Any endpoint can return `400 BAD_REQUEST` for malformed JSON or an invalid id, `401 UNAUTHENTICATED`, `403 INVALID_CSRF_TOKEN` and `500 INTERNAL_ERROR`.

## Authentication

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Log in and receive the session cookie |
| POST | `/api/auth/logout` | Public | Delete the session and clear the cookie |
| GET | `/api/auth/me` | Logged in | The current user |
| POST | `/api/auth/password` | Logged in | Change your own password. Ends all your sessions and sets a new cookie |
| POST | `/api/auth/password-reset` | Public | Email a reset link to `email` |
| POST | `/api/auth/password-reset/confirm` | Public | Set `newPassword` with the `token` from the link. Ends all sessions of the user |

There is no public registration endpoint. Admins register users with `POST /api/users`, see [Users](#users). While `mustChangePassword` is `true` in the current user, every endpoint that needs a login returns `403 FORBIDDEN`, except `/api/auth/me` and `/api/auth/password`.

Changing a password needs `{ "currentPassword": "...", "newPassword": "..." }`. A password has at least 8 characters and at most 72 bytes. See [Authentication and security](security.md) for how sessions work.

Asking for a reset link always returns 204, whether or not the email has an account. A second link for the same account can be sent after one minute, and it replaces the first.

| Status | Code | Meaning |
|---|---|---|
| 400 | `INCORRECT_PASSWORD` | The current password is wrong |
| 400 | `PASSWORD_UNCHANGED` | The new password is the same as the current one |
| 400 | `INVALID_RESET_LINK` | The reset link has expired, was used, or was replaced |
| 401 | `UNAUTHENTICATED` | Not logged in, or the session ended |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password. The response does not say which |
| 403 | `FORBIDDEN` | Logged in, but the role is not allowed, or a temporary password was not changed yet |
| 403 | `INVALID_CSRF_TOKEN` | The CSRF header is missing or wrong |
| 403 | `ACCOUNT_DISABLED` | Correct password, but the account is deactivated |
| 429 | `TOO_MANY_ATTEMPTS` | Too many wrong passwords, at login or when changing the password, or too many reset links |

## Requests

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/requests` | Logged in | List requests. Admins get all of them, users only their own |
| POST | `/api/requests` | Logged in | Create a request. It always starts as `PENDING` |
| GET | `/api/requests/{id}` | Owner or admin | Request details |
| GET | `/api/requests/{id}/history` | Owner or admin | Status changes, oldest first |
| GET | `/api/requests/{id}/edits` | Owner or admin | Changed fields and files, oldest first |
| GET | `/api/requests/{id}/comments` | Owner or admin | Comments, oldest first |
| POST | `/api/requests/{id}/comments` | Owner or admin | Add a comment |
| GET | `/api/requests/export` | Admin | Download requests as a CSV file |
| GET | `/api/requests/statistics` | Admin | Counts for the dashboard charts |
| PUT | `/api/requests/{id}` | Owner | Replace the title, description, category and priority |
| DELETE | `/api/requests/{id}` | Owner or admin | Cancel the request |
| PATCH | `/api/requests/{id}/status` | Admin | Move the request to its next status |

- **Editing:** only the owner can edit, and only while the request is `PENDING`. Admins change the status, not the content.
- **Outdated edits:** send the `revision` the edit started from. If the request was edited since, the answer is 409 `OUTDATED_EDIT`. Without a `revision`, the edit is always saved.
- **Cancelling:** allowed while the request is `PENDING` or `IN_PROGRESS`. It sets the status to `CANCELLED` and keeps the record. The body is optional: `{ "message": "No longer needed" }`, up to 500 characters. The history shows the message to the owner and admins.
- **Comments:** `{ "text": "Which model is it?" }`, up to 2000 characters. Allowed in every status.
- **Export:** takes the same filters and sorting as the list, and ignores `page` and `limit`. Text that a spreadsheet would run as a formula gets an apostrophe in front. Categories are written by name.
- **Other people's requests:** return 404, the same as a missing request, so ids do not reveal what exists.

### Search, filters, sorting and pagination

Example: `GET /api/requests?page=1&limit=10&search=payment&status=PENDING`

| Parameter | Values | Default |
|---|---|---|
| `page` | From 1 | 1 |
| `limit` | 1 to 100 | 10 |
| `search` | Text in the title or description, ignoring case. Up to 100 characters | None |
| `status`, `category`, `priority` | One value each, with the `code` of a category. Filters are combined | None |
| `sort` | `createdAt`, `updatedAt`, `priority` (by importance) | `createdAt` |
| `order` | `asc`, `desc` | `desc` |

```json
{ "items": [], "page": 1, "limit": 10, "totalItems": 0, "totalPages": 0 }
```

Search uses PostgreSQL trigram indexes, so it stays fast on a large table. Searches shorter than three characters cannot use them well.

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A field or list parameter is invalid. See `fieldErrors` |
| 400 | `CATEGORY_UNAVAILABLE` | The category does not exist or is inactive |
| 403 | `FORBIDDEN` | A user tried to set a status, or an admin tried to edit someone else's request |
| 404 | `NOT_FOUND` | The request does not exist or belongs to someone else |
| 409 | `REQUEST_NOT_EDITABLE` | The request is no longer `PENDING` |
| 409 | `OUTDATED_EDIT` | The request was edited after the `revision` that was sent |
| 409 | `INVALID_STATUS_TRANSITION` | The workflow does not allow this change |
| 409 | `CONCURRENT_UPDATE` | Someone else changed the request at the same moment |

A request looks like this:

```json
{
  "id": 5,
  "title": "Broken laptop",
  "description": "It will not start.",
  "category": "TECHNICAL",
  "priority": "HIGH",
  "status": "PENDING",
  "owner": { "id": 2, "name": "Demo User", "email": "demo@example.com" },
  "revision": 0,
  "createdAt": "2026-01-01T10:00:00Z",
  "updatedAt": "2026-01-01T10:00:00Z"
}
```

Creating and editing need all four of `title` (up to 150 characters), `description` (up to 4000), `category` and `priority`. The `category` is the `code` of an active [category](#categories). An edit can also keep the category the request already has. Changing the status needs `{ "status": "IN_PROGRESS" }`, and can include a `message` of up to 500 characters.

The history is a list of changes. It shows names but no emails, because owners see it too:

```json
[{ "id": 1, "from": "PENDING", "to": "IN_PROGRESS", "changedBy": "Administrator", "changedAt": "2026-01-02T10:00:00Z", "message": null }]
```

The edits have one entry per changed field: `TITLE`, `DESCRIPTION`, `CATEGORY`, `PRIORITY` or `FILE`. For a file that was added `from` is `null`, and for one that was removed `to` is:

```json
[{ "id": 1, "field": "PRIORITY", "from": "LOW", "to": "HIGH", "changedBy": "Demo User", "changedAt": "2026-01-01T11:00:00Z" }]
```

Comments also show names only. `byOwner` is `false` for a comment by an admin on someone else's request:

```json
[{ "id": 1, "author": "Administrator", "byOwner": false, "text": "Which model is it?", "createdAt": "2026-01-02T10:00:00Z" }]
```

The statistics cover all requests. `openByCategory` has every active category, and inactive ones that still have open requests. `createdByDay` has the last 7 days, `createdByWeek` the last 8 weeks and `createdByMonth` the last 12 months. Each includes the current one and is sorted oldest first. Weeks start on Monday, and all dates are in UTC:

```json
{
  "openByCategory": [{ "category": "TECHNICAL", "count": 3 }],
  "createdByDay": [{ "date": "2026-01-07", "count": 2 }],
  "createdByWeek": [{ "weekStart": "2026-01-05", "count": 8 }],
  "createdByMonth": [{ "monthStart": "2026-01-01", "count": 21 }]
}
```

## Categories

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/categories` | Logged in | List all categories by name, including inactive ones |
| POST | `/api/categories` | Admin | Create a category: `{ "name": "Hardware" }` |
| PATCH | `/api/categories/{code}` | Admin | Change the `name`, `active`, or both |

```json
[{ "code": "CATEGORY_1", "name": "Hardware", "active": true }]
```

The server chooses the `code`, and it never changes. A name has up to 40 characters. Categories cannot be deleted, because old requests keep them.

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | The name is invalid, or neither `name` nor `active` was sent |
| 404 | `NOT_FOUND` | The category does not exist |
| 409 | `CATEGORY_NAME_TAKEN` | Another category has this name, ignoring case |
| 409 | `LAST_CATEGORY` | The last active category cannot be deactivated |

## Attachments

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/requests/{id}/attachments` | Owner or admin | List the files, oldest first |
| POST | `/api/requests/{id}/attachments` | Owner | Add one file, sent as `multipart/form-data` in the field `file` |
| GET | `/api/requests/{id}/attachments/{fileId}` | Owner or admin | Download a file. With `?view=true`, browsers show PNG, JPG, PDF, TXT and LOG files instead |
| DELETE | `/api/requests/{id}/attachments/{fileId}` | Owner | Remove a file |

- **Limits:** PNG, JPG, PDF, DOCX, XLSX, TXT or LOG, up to 5 MB each, and at most 5 files per request.
- **When:** files can be added while the request is `PENDING` or `IN_PROGRESS`, and removed only while it is `PENDING`.

With the cookies from [Trying it out](#trying-it-out):

```bash
curl -b cookies.txt -H "X-XSRF-TOKEN: $TOKEN" -F "file=@screenshot.png" $API/requests/5/attachments
```

```json
{ "id": 1, "name": "screenshot.png", "contentType": "image/png", "size": 48213, "createdAt": "2026-01-01T10:00:00Z" }
```

| Status | Code | Meaning |
|---|---|---|
| 400 | `INVALID_FILE` | The file is empty, its type is not allowed, its content does not match its name, or the name is too long |
| 403 | `FORBIDDEN` | An admin tried to change the files of someone else's request |
| 404 | `NOT_FOUND` | The request or file does not exist, or the request belongs to someone else |
| 409 | `TOO_MANY_FILES` | The request already has 5 files |
| 409 | `REQUEST_CLOSED` | The request is `RESOLVED` or `CANCELLED`, so no files can be added |
| 409 | `REQUEST_NOT_EDITABLE` | The request is no longer `PENDING`, so no files can be removed |
| 413 | `FILE_TOO_LARGE` | The file is larger than 5 MB |

## Users

Every endpoint here needs the `ADMIN` role.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/users` | List users by name |
| POST | `/api/users` | Register a user with a `name`, `email`, `role` and temporary `password` |
| PUT | `/api/users/{id}/password` | Set a new temporary `password` and log the user out everywhere |
| PATCH | `/api/users/{id}` | Change the `role`, the `active` flag, or both. A field left out stays the same |

The list accepts `page`, `limit`, `search` (name or email), `role` and `active`, and returns the same page format as the requests list.

- **Registering a user:** `{ "name": "Jane Doe", "email": "jane@example.com", "role": "USER", "password": "..." }` returns 201 with the new user. The role is `USER` or `ADMIN`.
- **Temporary passwords:** the user must change it at the next login. The API never returns a password, so the admin passes it on.
- **Deactivating:** users are never deleted, so their requests keep an owner. Deactivating someone also deletes their sessions, so they must log in again if the account is reactivated.
- **Last admin:** the last active admin cannot be demoted or deactivated. The check locks the admin rows, so two admins cannot remove each other at the same moment.

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A value is invalid, or neither `role` nor `active` was sent |
| 404 | `NOT_FOUND` | The user does not exist |
| 409 | `EMAIL_TAKEN` | An account with this email already exists |
| 409 | `LAST_ADMIN` | The change would leave no active admin |
