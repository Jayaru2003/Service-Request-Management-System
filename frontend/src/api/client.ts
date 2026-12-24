type ApiErrorBody = {
  code?: string
  message?: string
  fieldErrors?: Record<string, string>
}

/** One page of a list, as every list endpoint returns it. */
export type PageOf<T> = {
  items: T[]
  page: number
  limit: number
  totalItems: number
  totalPages: number
}

export class ApiError extends Error {
  /** The HTTP status, or 0 when the server could not be reached. */
  readonly status: number
  readonly code: string
  readonly fieldErrors: Record<string, string>

  constructor(status: number, body: ApiErrorBody) {
    super(body.message ?? 'Something went wrong. Please try again.')
    this.name = 'ApiError'
    this.status = status
    this.code = body.code ?? 'UNKNOWN'
    this.fieldErrors = body.fieldErrors ?? {}
  }
}

/** Calls the backend and turns every failed response into an ApiError. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await send<T>(path, init)
  } catch (error) {
    // The rejected response carries a fresh token cookie, so one retry is enough.
    if (error instanceof ApiError && error.code === 'INVALID_CSRF_TOKEN') return send<T>(path, init)
    throw error
  }
}

async function send<T>(path: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  // The browser itself describes a form with files.
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  // The backend requires this on every request that changes something.
  const token = readCookie('XSRF-TOKEN')
  if (token && init.method && init.method !== 'GET') headers.set('X-XSRF-TOKEN', token)

  const response = await fetch(`/api${path}`, { ...init, headers }).catch((error: unknown) => {
    // fetch reports a failed connection as a TypeError.
    if (!(error instanceof TypeError)) throw error
    throw new ApiError(0, {
      code: 'SERVER_UNAVAILABLE',
      message: 'The server is unavailable. Please try again later.',
    })
  })

  if (!response.ok) {
    // A proxy or gateway may answer with a non-JSON body.
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody
    throw new ApiError(response.status, body)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

function readCookie(name: string): string | undefined {
  const prefix = `${name}=`
  const cookie = document.cookie.split('; ').find((entry) => entry.startsWith(prefix))
  return cookie && decodeURIComponent(cookie.slice(prefix.length))
}
