export class PublicApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
    this.name = 'PublicApiError'
  }
}

const baseUrl = (import.meta.env.VITE_PUBLIC_API_BASE_URL || '').replace(/\/$/, '')

/** Uses the configured public gateway/BFF only. Feature components never select service hosts. */
export async function publicApiRequest<T>(route: string, init: RequestInit = {}): Promise<T> {
  if (!baseUrl)
    throw new PublicApiError('Public API base URL is not configured.', 0, 'API_NOT_CONFIGURED')
  if (/^[a-z]+:\/\//i.test(route))
    throw new PublicApiError('Absolute service URLs are not allowed.', 0, 'INVALID_ROUTE')
  const path = route.startsWith('/') ? route : '/' + route
  const response = await fetch(baseUrl + path, {
    ...init,
    credentials: 'include',
    headers: { Accept: 'application/json', ...init.headers },
  })
  if (!response.ok) {
    let code: string | undefined
    try {
      code = (await response.clone().json()).code
    } catch {
      /* response may not be JSON */
    }
    throw new PublicApiError('Public API request failed.', response.status, code)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
