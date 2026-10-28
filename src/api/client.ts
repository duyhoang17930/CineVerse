export class PublicApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly requestId?: string,
  ) {
    super(message)
    this.name = 'PublicApiError'
  }
}

const baseUrl = (import.meta.env.VITE_PUBLIC_API_BASE_URL || '').replace(/\/$/, '')
let csrfTokenPromise: Promise<string> | undefined

/** Uses the configured public gateway/BFF only. Feature components never select service hosts. */
export async function publicApiRequest<T>(route: string, init: RequestInit = {}): Promise<T> {
  if (!baseUrl)
    throw new PublicApiError('Public API base URL is not configured.', 0, 'API_NOT_CONFIGURED')
  if (/^[a-z]+:\/\//i.test(route) || route.startsWith('//')) {
    throw new PublicApiError('Absolute service URLs are not allowed.', 0, 'INVALID_ROUTE')
  }
  const path = route.startsWith('/') ? route : '/' + route
  if (!path.startsWith('/api/')) {
    throw new PublicApiError('Only public gateway routes are allowed.', 0, 'INVALID_ROUTE')
  }

  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('X-CSRF-Token', await getCsrfToken())
  }
  const response = await fetch(baseUrl + path, {
    ...init,
    method,
    credentials: 'include',
    headers,
  })
  if (!response.ok) {
    let code: string | undefined
    let message = 'Public API request failed.'
    let requestId: string | undefined
    try {
      const payload: unknown = await response.clone().json()
      if (payload && typeof payload === 'object' && 'error' in payload) {
        const error = (payload as { error?: unknown }).error
        if (error && typeof error === 'object') {
          const record = error as { code?: unknown; message?: unknown; requestId?: unknown }
          if (typeof record.code === 'string') code = record.code
          if (typeof record.message === 'string') message = record.message
          if (typeof record.requestId === 'string') requestId = record.requestId
        }
      }
    } catch {
      /* A non-JSON gateway response still becomes a safe typed error. */
    }
    throw new PublicApiError(message, response.status, code, requestId)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

async function getCsrfToken(): Promise<string> {
  if (!csrfTokenPromise) {
    csrfTokenPromise = (async () => {
      const response = await fetch(baseUrl + '/api/auth/csrf', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) {
        throw new PublicApiError(
          'The security token could not be refreshed.',
          response.status,
          'CSRF_UNAVAILABLE',
        )
      }
      const token = response.headers.get('x-csrf-token') ?? readCsrfCookie()
      if (!token) {
        throw new PublicApiError(
          'The security token was not returned by the gateway.',
          0,
          'CSRF_UNAVAILABLE',
        )
      }
      return token
    })().catch((error: unknown) => {
      csrfTokenPromise = undefined
      throw error
    })
  }
  return csrfTokenPromise
}

function readCsrfCookie(): string | undefined {
  if (typeof document === 'undefined') return undefined
  const pair = document.cookie
    .split('; ')
    .find((item) => item.startsWith('cv-csrf=') || item.startsWith('__Host-cv-csrf='))
  return pair?.slice(pair.indexOf('=') + 1)
}
