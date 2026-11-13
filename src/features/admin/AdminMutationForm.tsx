import { useEffect, type FormEventHandler, type ReactNode } from 'react'
import { PublicApiError } from '../../api/client'

interface AdminMutationFormProps {
  children: ReactNode
  onSubmit: FormEventHandler<HTMLFormElement>
  isDirty: boolean
  isPending: boolean
  saveLabel: string
  error?: string | PublicApiError | null
  notice?: string
  disableSave?: boolean
  cancelHref?: string
  cancelLabel?: string
  onCancel?: () => void
}

/** Shared accessible states for admin create and edit forms. */
export function AdminMutationForm({
  children,
  onSubmit,
  isDirty,
  isPending,
  saveLabel,
  error,
  notice,
  disableSave = false,
  cancelHref,
  cancelLabel = 'Hủy',
  onCancel,
}: AdminMutationFormProps) {
  useEffect(() => {
    if (!isDirty || isPending) return
    const warnBeforeLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeLeave)
    return () => window.removeEventListener('beforeunload', warnBeforeLeave)
  }, [isDirty, isPending])

  const errorMessage = error instanceof PublicApiError ? error.message : error
  const requestId = error instanceof PublicApiError ? error.requestId : undefined
  const conflict = error instanceof PublicApiError && error.status === 409

  return (
    <form onSubmit={onSubmit} aria-busy={isPending}>
      <div className="space-y-5">{children}</div>

      {conflict && (
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          Bản ghi này đã thay đổi sau khi bạn mở. Hãy tải lại phiên bản mới nhất trước khi lưu lại.
        </p>
      )}
      {errorMessage && (
        <div
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <p>{errorMessage}</p>
          {requestId && <p className="mt-1 text-xs">Mã tham chiếu: {requestId}</p>}
        </div>
      )}
      {notice && (
        <p
          className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900"
          role="status"
        >
          {notice}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#ededf0] pt-5">
        {onCancel && (
          <button className="admin-button admin-button-secondary" type="button" onClick={onCancel}>
            {cancelLabel}
          </button>
        )}
        {!onCancel && cancelHref && (
          <a className="admin-button admin-button-secondary" href={cancelHref}>
            {cancelLabel}
          </a>
        )}
        <button
          className="admin-button admin-button-primary"
          type="submit"
          disabled={isPending || disableSave || !isDirty}
        >
          {isPending ? 'Đang lưu…' : saveLabel}
        </button>
      </div>
    </form>
  )
}
