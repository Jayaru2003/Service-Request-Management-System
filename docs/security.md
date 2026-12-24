# Authentication and security

## How it works

- **Sessions:** login creates a random token in an `HttpOnly`, `SameSite=Lax` cookie. The database stores only its SHA-256 hash. Logout deletes the session, so an old cookie stops working at once.
- **Passwords:** stored as BCrypt hashes. BCrypt limits a password to 72 bytes.
- **Registration:** only admins can register users, and the backend checks this. There is no public registration endpoint. The admin sets a temporary password and passes it on privately.
- **Temporary passwords:** until the user replaces it, their session has no role, so the backend allows only reading their profile, changing the password and logging out. Changing or resetting a password ends all existing sessions.
- **Reset links:** a random token that works once, for 30 minutes. The database stores only its hash. It sits behind the `#` in the link, so it never reaches server logs. A password change or reset, or deactivating the account, cancels it.
- **No account guessing:** asking for a reset link gives the same answer for every email. The lookup runs in the background, so the response time is the same too.
- **Roles:** read from the database on every request, never from the client. Deactivating a user takes effect immediately.
- **Default rule:** every endpoint needs a login unless it is listed as public in `SecurityConfig`. `/api/users` needs the `ADMIN` role.
- **CSRF:** every POST, PUT, PATCH and DELETE must copy the `XSRF-TOKEN` cookie into an `X-XSRF-TOKEN` header. Any GET response sets the cookie. Swagger UI does this for you.
- **Login limit:** wrong current passwords when changing a password count too. After 5 failed attempts for the same email from the same address, login is blocked until 15 minutes after the first one. Counts are kept in memory, so they reset on restart and are not shared between servers.

## Why sessions instead of JWT

A JWT stays valid until it expires, even after logout, unless the server keeps a list of revoked tokens. A session row can simply be deleted. The cost is one database lookup per request, which also gives the current role and account status.

## Who can do what

| Action | User | Admin |
|---|---|---|
| Create a request | Yes | Yes |
| View a request | Own only | All |
| Edit a request | Own, while `PENDING` | Own, while `PENDING` |
| Cancel a request | Own, while `PENDING` or `IN_PROGRESS` | Any, while `PENDING` or `IN_PROGRESS` |
| See a request's history, with the names of the people who changed it | Own only | All |
| Read and write comments | Own only | All |
| List and download the files of a request | Own only | All |
| Add files to a request | Own, while `PENDING` or `IN_PROGRESS` | Own, while `PENDING` or `IN_PROGRESS` |
| Remove files from a request | Own, while `PENDING` | Own, while `PENDING` |
| See the dashboard statistics | No | Yes |
| Change a request's status | No | Yes |
| Download requests as a CSV file | No | Yes |
| Change their own password | Yes | Yes |
| See the categories | Yes | Yes |
| Add, rename, activate and deactivate categories | No | Yes |
| Register, list and manage users, and reset passwords | No | Yes |

`SecurityConfig` checks roles by URL, and `RequestService` and `AttachmentService` check ownership.

## Other protections

- **SQL injection:** all queries use bound parameters. Search also escapes the `%` and `_` wildcards.
- **Sorting:** only a fixed list of sort fields is accepted, so no other column can be probed.
- **Mass assignment:** request bodies map to small records without a role, owner or status, so extra fields are ignored. Only the admin endpoints accept a role or status.
- **Uploaded files:** only a fixed list of types is accepted, and the first bytes must match the file name. The type sent by the browser is ignored. Files are sent as a download, unless someone chooses to view an image, PDF or text file. Those types cannot run code inside the app, and `nosniff` stops browsers from treating them as another type. They are not scanned for viruses.
- **CSV files:** text that starts like a formula gets an apostrophe in front, so a request cannot run code in the spreadsheet of an admin.
- **Failed emails:** they are stored until they are sent, except reset links.
- **Error messages:** unexpected errors are logged on the server, and the client gets a general message without a stack trace.
- **Secrets:** they live in `.env`, which Git ignores. `.env.example` contains only placeholders.

## Before deploying

- Serve the app over HTTPS and set `SESSION_COOKIE_SECURE=true`.
- Use strong values for `POSTGRES_PASSWORD` and `ADMIN_PASSWORD`, and leave the demo user unset.
- Set the `MAIL_*` values with `MAIL_STARTTLS_REQUIRED=true`, and set `APP_URL` to the public address. Do not run Mailpit, because anyone who can open it can read reset links.
- Behind a reverse proxy, configure Spring's forwarded headers. Otherwise the login limit sees every visitor as the proxy's address. The Docker setup does this for its own nginx. If you put another proxy in front of that, nginx must be told to trust it.
