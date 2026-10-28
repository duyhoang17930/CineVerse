import { useCallback, useEffect, useState } from 'react'

export type ResourceState<T> =
  | { status: 'loading'; data: T | null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: T | null; error: Error }

export function useApiResource<T>(
  key: string,
  load: () => Promise<T>,
  enabled = true,
): ResourceState<T> & { retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [resource, setResource] = useState<{ key: string; state: ResourceState<T> }>({
    key,
    state: { status: 'loading', data: null, error: null },
  })
  const retry = useCallback(() => setAttempt((current) => current + 1), [])

  useEffect(() => {
    if (!enabled) {
      setResource({ key, state: { status: 'loading', data: null, error: null } })
      return
    }
    let active = true
    setResource((current) => ({
      key,
      state: {
        status: 'loading',
        data: current.key === key ? current.state.data : null,
        error: null,
      },
    }))
    load().then(
      (data) => {
        if (active) setResource({ key, state: { status: 'ready', data, error: null } })
      },
      (error: unknown) => {
        if (active) {
          setResource({
            key,
            state: {
              status: 'error',
              data: null,
              error: error instanceof Error ? error : new Error('The request failed.'),
            },
          })
        }
      },
    )
    return () => {
      active = false
    }
  }, [key, attempt, enabled])

  const state =
    resource.key === key ? resource.state : { status: 'loading' as const, data: null, error: null }
  return { ...state, retry }
}

export function ApiResourceMessage({
  state,
  empty,
  isEmpty = false,
}: {
  state: ResourceState<unknown> & { retry: () => void }
  empty?: string
  isEmpty?: boolean
}) {
  if (state.status === 'loading') {
    return (
      <p role="status" className="py-8 text-center text-muted">
        Đang tải…
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="my-6 rounded border border-red-200 bg-red-50 p-4 text-sm">
        <p>Không thể tải dữ liệu.</p>
        <button type="button" className="mt-3 font-semibold text-brand" onClick={state.retry}>
          Thử lại
        </button>
      </div>
    )
  }
  if (state.status === 'ready' && isEmpty) {
    return (
      <p role="status" className="py-8 text-center text-muted">
        {empty ?? 'Chưa có dữ liệu được công bố.'}
      </p>
    )
  }
  return null
}
