/**
 * Shared CineVerse staff-console UI kit.
 *
 * Visual language follows the public CineVerse site: Nunito Sans, brand blue (#034ea2) for
 * navigation/links/headings with the blue left-bar section title, orange (#f58020) for
 * primary actions. Every admin workspace should build from these pieces so lists, forms,
 * and charts look and behave the same.
 */
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type DependencyList,
  type RefObject,
} from 'react'
import { PublicApiError } from '../../api/client'

/* ------------------------------------------------------------------ tokens */

export const adminColors = {
  blue: '#034ea2',
  navy: '#0b2a5b',
  orange: '#f58020',
  ink: '#1f2433',
  muted: '#6b7080',
  line: '#e3e7ef',
  paper: '#f4f6fa',
} as const

/** Validated categorical order (brand blue, brand orange, aqua, yellow). Never cycle past 4. */
export const seriesColors = ['#034ea2', '#f58020', '#1baf7a', '#eda100'] as const

/** Reserved status colors; always paired with a text label. */
export const statusColors = {
  good: '#0ca30c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b',
  neutral: '#9aa1b1',
  info: '#034ea2',
} as const

export type StatusTone = keyof typeof statusColors

const statusToneMap: Record<string, StatusTone> = {
  published: 'good',
  active: 'good',
  open: 'good',
  succeeded: 'good',
  resolved: 'good',
  confirmed: 'good',
  paid: 'good',
  draft: 'neutral',
  closed: 'neutral',
  new: 'info',
  in_review: 'warning',
  in_progress: 'warning',
  pending: 'warning',
  awaiting_payment: 'warning',
  refund_pending: 'warning',
  changes_requested: 'serious',
  reconciliation_required: 'serious',
  reconciliation: 'serious',
  late_success: 'serious',
  provider_unconfigured: 'neutral',
  archived: 'neutral',
  expired: 'neutral',
  refunded: 'neutral',
  cancelled: 'critical',
  failed: 'critical',
  spam: 'critical',
  low_stock: 'serious',
  out_of_stock: 'critical',
}

export function statusTone(status: string): StatusTone {
  return statusToneMap[status] ?? 'neutral'
}

/** Vietnamese display labels for API status/enum values (API values stay English). */
export const statusLabels: Record<string, string> = {
  draft: 'Bản nháp',
  in_review: 'Chờ duyệt',
  changes_requested: 'Cần chỉnh sửa',
  published: 'Đã xuất bản',
  archived: 'Đã lưu trữ',
  active: 'Đang hoạt động',
  open: 'Đang mở bán',
  closed: 'Tạm đóng',
  cancelled: 'Đã hủy',
  new: 'Mới',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  spam: 'Spam',
  pending: 'Đang chờ',
  succeeded: 'Thành công',
  failed: 'Thất bại',
  late_success: 'Thành công muộn',
  refund_pending: 'Chờ hoàn tiền',
  refunded: 'Đã hoàn tiền',
  reconciliation_required: 'Cần đối soát',
  reconciliation: 'Đang đối soát',
  provider_unconfigured: 'Chưa cấu hình cổng',
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  confirmed: 'Đã xác nhận',
  expired: 'Hết hạn',
  now_showing: 'Đang chiếu',
  coming_soon: 'Sắp chiếu',
  ended: 'Đã kết thúc',
  low_stock: 'Sắp hết hàng',
  out_of_stock: 'Hết hàng',
  unverified: 'Chưa xác minh',
  approved: 'Đã duyệt',
  rejected: 'Bị từ chối',
}

export function statusLabel(status: string): string {
  return statusLabels[status] ?? humanize(status)
}

export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, ' ').trim()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/* -------------------------------------------------------------- formatting */

export function formatMoney(amount: string | number | null | undefined, currency = 'VND') {
  if (amount === null || amount === undefined || amount === '') return '—'
  const value = typeof amount === 'number' ? amount : Number(amount)
  if (!Number.isFinite(value)) return String(amount)
  try {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'VND' ? 0 : 2,
    }).format(value)
  } catch {
    return `${value.toLocaleString('vi-VN')} ${currency}`
  }
}

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat('vi-VN').format(value)
}

export function formatCompact(value: number) {
  return new Intl.NumberFormat('vi-VN', { notation: 'compact', maximumFractionDigits: 1 }).format(
    value,
  )
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Strictly parses a whole-number money amount typed by staff (VND has no minor unit).
 * Accepts plain digits or thousands groups separated by `.`, `,`, space, or `_`
 * ("120000", "120.000", "120,000"). Never drops a minus sign or decimal part silently:
 * anything else is rejected with a Vietnamese message.
 */
export function parseMoneyInput(
  raw: string,
  { allowZero = false }: { allowZero?: boolean } = {},
): { ok: true; value: string } | { ok: false; error: string } {
  const text = raw.trim()
  if (!text) return { ok: false, error: 'Nhập số tiền.' }
  if (text.includes('-')) return { ok: false, error: 'Số tiền không được âm.' }
  if (!/^(\d+|\d{1,3}([.,\s_]\d{3})+)$/.test(text)) {
    return {
      ok: false,
      error: 'Số tiền phải là số nguyên (VND), ví dụ 120000 hoặc 120.000 — không có phần thập phân.',
    }
  }
  const digits = text.replace(/[.,\s_]/g, '').replace(/^0+(?=\d)/, '')
  if (digits.length > 15) return { ok: false, error: 'Số tiền quá lớn.' }
  if (!allowZero && /^0+$/.test(digits)) return { ok: false, error: 'Số tiền phải lớn hơn 0.' }
  return { ok: true, value: digits }
}

/** `datetime-local` input value (local time) from an ISO string. */
export function toLocalInputValue(iso: string | null | undefined) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

/** ISO string from a `datetime-local` input value. */
export function fromLocalInputValue(value: string) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function errorMessage(reason: unknown, fallback: string) {
  return reason instanceof PublicApiError ? reason.message : fallback
}

/* ------------------------------------------------------------------- hooks */

export interface AdminResource<T> {
  data: T | null
  error: string
  loading: boolean
  reload: () => void
}

/** Loads one admin resource and ignores stale responses after dependency changes. */
export function useAdminResource<T>(
  loader: () => Promise<T>,
  deps: DependencyList,
  fallbackError = 'Không thể tải dữ liệu này.',
): AdminResource<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    loaderRef
      .current()
      .then((value) => {
        if (active) setData(value)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(errorMessage(reason, fallbackError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])
  return { data, error, loading, reload }
}

/** Runs one mutation at a time and tracks its pending/error state. */
export function useAdminMutation() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | PublicApiError | null>(null)
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    setPending(true)
    setError(null)
    try {
      return await action()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError ? reason : 'Không thể lưu thay đổi. Vui lòng thử lại.',
      )
      return undefined
    } finally {
      setPending(false)
    }
  }, [])
  return { pending, error, setError, run }
}

/* ------------------------------------------------------------------ layout */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  backHref,
  backLabel = 'Quay lại',
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  backHref?: string
  backLabel?: string
}) {
  return (
    <header className="mb-6">
      {backHref && (
        <a
          href={backHref}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#034ea2] hover:underline"
        >
          <span aria-hidden="true">←</span> {backLabel}
        </a>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-[#f58020]">
              {eyebrow}
            </p>
          )}
          <h1 className="admin-title mt-1.5 text-2xl font-extrabold tracking-tight text-[#1f2433] sm:text-[28px]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#6b7080]">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  )
}

export function Panel({
  title,
  description,
  actions,
  children,
  className = '',
  padded = true,
}: {
  title?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  padded?: boolean
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-[#e3e7ef] bg-white shadow-[0_1px_2px_rgba(16,24,40,.04)] ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f6] px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 className="admin-section-title text-[15px] font-extrabold text-[#1f2433]">
                {title}
              </h2>
            )}
            {description && <p className="mt-1 text-xs leading-5 text-[#6b7080]">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-[#e3e7ef] bg-white p-4">
      {children}
    </div>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ value: T; label: string; count?: number }>
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="mb-5 flex gap-1 border-b border-[#e3e7ef]">
      {tabs.map((tab) => {
        const selected = tab.value === value
        return (
          <button
            key={tab.value}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-bold transition ${selected ? 'border-[#034ea2] text-[#034ea2]' : 'border-transparent text-[#6b7080] hover:text-[#1f2433]'}`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span
                className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${selected ? 'bg-[#e8f0fb] text-[#034ea2]' : 'bg-[#f1f3f7] text-[#6b7080]'}`}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/* ---------------------------------------------------------------- feedback */

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = statusTone(status)
  const color = statusColors[tone]
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#e3e7ef] bg-white px-2.5 py-1 text-[11px] font-bold text-[#3b4152]">
      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />
      {label ?? statusLabel(status)}
    </span>
  )
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error'
  children: ReactNode
}) {
  const styles = {
    info: 'border-[#cfe0f5] bg-[#f1f6fd] text-[#0b2a5b]',
    success: 'border-green-200 bg-green-50 text-green-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800',
  }[tone]
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm leading-6 ${styles}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

export function ErrorNotice({ error }: { error: string | PublicApiError | null | undefined }) {
  if (!error) return null
  const message = error instanceof PublicApiError ? error.message : error
  const requestId = error instanceof PublicApiError ? error.requestId : undefined
  const conflict = error instanceof PublicApiError && error.status === 409
  return (
    <Notice tone={conflict ? 'warning' : 'error'}>
      <p>{message}</p>
      {conflict && (
        <p className="mt-1 text-xs">
          Bản ghi có thể đã thay đổi hoặc trạng thái hiện tại không cho phép thao tác này. Hãy tải
          lại và thử lần nữa.
        </p>
      )}
      {requestId && <p className="mt-1 text-xs opacity-80">Mã tham chiếu: {requestId}</p>}
    </Notice>
  )
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string
  body?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#cfd6e3] bg-[#fafbfd] px-6 py-10 text-center">
      <p className="text-sm font-extrabold text-[#1f2433]">{title}</p>
      {body && <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[#6b7080]">{body}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-11 animate-pulse rounded-lg bg-[#f1f3f7]" />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ tables */

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  align?: 'left' | 'right' | 'center'
  className?: string
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  loading,
  empty,
  caption,
}: {
  columns: Array<Column<T>>
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  loading?: boolean
  empty?: ReactNode
  caption?: string
}) {
  if (loading && rows.length === 0) return <LoadingRows />
  if (!loading && rows.length === 0) return <>{empty ?? <EmptyState title="Không có bản ghi nào" />}</>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-[#e3e7ef] bg-[#f7f9fc]">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={`px-4 py-3 text-[11px] font-extrabold uppercase tracking-wider text-[#6b7080] ${column.align === 'right' ? 'text-right' : column.align === 'center' ? 'text-center' : ''}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={loading ? 'opacity-60' : ''}>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-b border-[#eef1f6] last:border-0 ${onRowClick ? 'cursor-pointer hover:bg-[#f7f9fc]' : ''}`}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-4 py-3 align-middle text-[#3b4152] ${column.align === 'right' ? 'text-right tabular-nums' : column.align === 'center' ? 'text-center' : ''} ${column.className ?? ''}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pager({
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  summary,
}: {
  hasPrevious: boolean
  hasNext: boolean
  onPrevious: () => void
  onNext: () => void
  summary?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-5 py-3">
      <span className="text-xs text-[#6b7080]">{summary}</span>
      <div className="flex gap-2">
        <button
          type="button"
          className="admin-button admin-button-secondary admin-button-sm"
          disabled={!hasPrevious}
          onClick={onPrevious}
        >
          Trang trước
        </button>
        <button
          type="button"
          className="admin-button admin-button-secondary admin-button-sm"
          disabled={!hasNext}
          onClick={onNext}
        >
          Trang sau
        </button>
      </div>
    </div>
  )
}

/** Cursor pagination state shared by list screens. */
export function useCursorPager() {
  const [cursor, setCursor] = useState<string | undefined>()
  const [history, setHistory] = useState<Array<string | undefined>>([])
  return {
    cursor,
    hasPrevious: history.length > 0,
    next(nextCursor: string | null | undefined) {
      if (!nextCursor) return
      setHistory((previous) => [...previous, cursor])
      setCursor(nextCursor)
    },
    previous() {
      setHistory((previous) => {
        const copy = [...previous]
        setCursor(copy.pop())
        return copy
      })
    },
    reset() {
      setCursor(undefined)
      setHistory([])
    },
  }
}

/* ------------------------------------------------------------------- forms */

export const inputClass =
  'h-10 w-full rounded-lg border border-[#d5dbe6] bg-white px-3 text-sm text-[#1f2433] outline-none transition placeholder:text-[#9aa1b1] focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15 disabled:bg-[#f4f6fa] disabled:text-[#9aa1b1]'
export const textareaClass =
  'min-h-28 w-full rounded-lg border border-[#d5dbe6] bg-white px-3 py-2.5 text-sm leading-6 text-[#1f2433] outline-none transition focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15'

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className = '',
}: {
  label: string
  hint?: ReactNode
  error?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-bold text-[#3b4152]">
        {label}
        {required && <span className="ml-0.5 text-[#d03b3b]">*</span>}
      </span>
      <span className="mt-1.5 block">{children}</span>
      {hint && !error && <span className="mt-1 block text-[11px] text-[#8a90a0]">{hint}</span>}
      {error && <span className="mt-1 block text-[11px] font-bold text-[#d03b3b]">{error}</span>}
    </label>
  )
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>
}

/* ------------------------------------------------------------ overlays */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Open modals, topmost last; only the topmost one reacts to Escape and traps Tab. */
const modalStack: string[] = []

/**
 * Shared modal keyboard behaviour: moves focus into the dialog when it opens, keeps Tab
 * inside it, routes Escape to the topmost dialog only, and restores focus on close.
 */
function useModalBehaviour(
  open: boolean,
  container: RefObject<HTMLElement | null>,
  onEscape: () => void,
) {
  const id = useId()
  const escapeRef = useRef(onEscape)
  escapeRef.current = onEscape
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    modalStack.push(id)
    const frame = requestAnimationFrame(() => {
      const root = container.current
      if (!root || root.contains(document.activeElement)) return
      const preferred =
        root.querySelector<HTMLElement>('[data-autofocus]') ??
        root.querySelector<HTMLElement>(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
        ) ??
        root.querySelector<HTMLElement>(FOCUSABLE)
      ;(preferred ?? root).focus()
    })
    const onKey = (event: KeyboardEvent) => {
      if (modalStack[modalStack.length - 1] !== id) return
      if (event.key === 'Escape') {
        event.preventDefault()
        escapeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const root = container.current
      if (!root) return
      const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      )
      if (!items.length) {
        event.preventDefault()
        root.focus()
        return
      }
      const first = items[0]!
      const last = items[items.length - 1]!
      const inside = root.contains(document.activeElement)
      if (event.shiftKey && (document.activeElement === first || !inside)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKey)
      const index = modalStack.lastIndexOf(id)
      if (index >= 0) modalStack.splice(index, 1)
      if (previous?.isConnected) previous.focus()
    }
  }, [open, id, container])
}

/**
 * Side panel for create/edit forms. Typing inside marks the panel as changed; closing it
 * through Escape, the backdrop, or the × button then asks before discarding the input.
 * Parents that close it after a successful save (setting `open` false or calling their own
 * handler) are not interrupted.
 */
export function Drawer({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  width = 'max-w-xl',
  confirmDiscard = true,
}: {
  open: boolean
  title: ReactNode
  description?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: string
  /** Ask before closing with unsaved input (default true). */
  confirmDiscard?: boolean
}) {
  const titleId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const dirty = useRef(false)
  const [askDiscard, setAskDiscard] = useState(false)

  useEffect(() => {
    dirty.current = false
    setAskDiscard(false)
  }, [open])

  const requestClose = useCallback(() => {
    if (confirmDiscard && dirty.current) {
      setAskDiscard(true)
      return
    }
    onClose()
  }, [confirmDiscard, onClose])

  useModalBehaviour(open, panel, requestClose)

  useEffect(() => {
    if (!open) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [open])

  if (!open) return null
  const markDirty = (event: { target: EventTarget }) => {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('input, textarea, select, [contenteditable="true"]')
    ) {
      dirty.current = true
    }
  }
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="presentation">
      <button
        type="button"
        aria-label="Đóng bảng"
        tabIndex={-1}
        className="absolute inset-0 bg-[#0b1530]/45"
        onClick={requestClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onInput={markDirty}
        onChange={markDirty}
        className={`relative flex h-full w-full ${width} flex-col bg-white shadow-2xl outline-none`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#e3e7ef] px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-extrabold text-[#1f2433]">
              {title}
            </h2>
            {description && <p className="mt-1 text-xs leading-5 text-[#6b7080]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-xl text-[#6b7080] hover:bg-[#f1f3f7]"
            aria-label="Đóng"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#e3e7ef] bg-[#fafbfd] px-4 py-4 sm:px-6">
            {footer}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={askDiscard}
        title="Bỏ các thay đổi chưa lưu?"
        body="Bạn đã nhập dữ liệu trong biểu mẫu này. Nếu đóng bây giờ, các thay đổi chưa lưu sẽ bị mất."
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Tiếp tục chỉnh sửa"
        tone="danger"
        onCancel={() => setAskDiscard(false)}
        onConfirm={() => {
          setAskDiscard(false)
          onClose()
        }}
      />
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Hủy',
  tone = 'primary',
  pending,
  error,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  pending?: boolean
  error?: string | PublicApiError | null
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}) {
  const titleId = useId()
  const bodyId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  // Escape cancels, unless the command is already running.
  useModalBehaviour(open, dialog, () => {
    if (!pending) onCancel()
  })
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="presentation">
      <button
        type="button"
        aria-label={cancelLabel}
        tabIndex={-1}
        className="absolute inset-0 bg-[#0b1530]/45"
        onClick={() => {
          if (!pending) onCancel()
        }}
      />
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        tabIndex={-1}
        className="relative max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none"
      >
        <h2 id={titleId} className="text-lg font-extrabold text-[#1f2433]">
          {title}
        </h2>
        {body && (
          <div id={bodyId} className="mt-2 text-sm leading-6 text-[#6b7080]">
            {body}
          </div>
        )}
        {children && <div className="mt-4">{children}</div>}
        {error && (
          <div className="mt-4">
            <ErrorNotice error={error} />
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            data-autofocus={children ? undefined : true}
            className="admin-button admin-button-secondary"
            disabled={pending}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={pending}
            className={`admin-button ${tone === 'danger' ? 'admin-button-danger' : 'admin-button-primary'}`}
            onClick={onConfirm}
          >
            {pending ? 'Đang xử lý…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ charts */

export function StatCard({
  label,
  value,
  hint,
  accent = '#034ea2',
  href,
  icon,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  accent?: string
  href?: string
  icon?: ReactNode
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold text-[#6b7080]">{label}</p>
        {icon && (
          <span
            aria-hidden="true"
            className="grid size-8 place-items-center rounded-lg text-sm font-black"
            style={{ background: `${accent}14`, color: accent }}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-[28px] font-extrabold leading-none tracking-tight text-[#1f2433] tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs leading-5 text-[#6b7080]">{hint}</p>}
    </>
  )
  const className =
    'block rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,.04)]'
  return href ? (
    <a href={href} className={`${className} transition hover:border-[#9dbbe3] hover:shadow-md`}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  )
}

export interface ChartDatum {
  label: string
  value: number
  color?: string
}

/**
 * Horizontal magnitude bars with the value always printed beside the bar (relief for
 * low-contrast slots). Bars share one scale so lengths compare directly.
 */
export function BarList({
  items,
  format = formatNumber,
  emptyLabel = 'Chưa có dữ liệu',
  color = '#034ea2',
}: {
  items: ChartDatum[]
  format?: (value: number) => string
  emptyLabel?: string
  color?: string
}) {
  const max = Math.max(0, ...items.map((item) => item.value))
  if (!items.length || max === 0) {
    return <p className="py-6 text-center text-xs text-[#8a90a0]">{emptyLabel}</p>
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label} className="group" title={`${item.label}: ${format(item.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate font-bold text-[#3b4152]">{item.label}</span>
            <span className="shrink-0 font-extrabold tabular-nums text-[#1f2433]">
              {format(item.value)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#eef1f6]">
            <div
              className="h-2 rounded-full transition-[width] duration-500 group-hover:opacity-80"
              style={{
                width: `${Math.max(item.value > 0 ? 2 : 0, (item.value / max) * 100)}%`,
                background: item.color ?? color,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Part-to-whole ring with a legend that always carries label + count + share. */
export function DonutChart({
  items,
  centerLabel,
  size = 148,
  format = formatNumber,
}: {
  items: ChartDatum[]
  centerLabel?: string
  size?: number
  format?: (value: number) => string
}) {
  const [hover, setHover] = useState<string | null>(null)
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const stroke = 18
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const gap = items.filter((item) => item.value > 0).length > 1 ? 2 : 0
  let offset = 0
  const active = hover ? items.find((item) => item.label === hover) : undefined
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`${centerLabel ?? 'Tổng'} ${format(total)}: ${items.map((item) => `${item.label} ${format(item.value)}`).join(', ')}`}
        className="shrink-0"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#eef1f6"
          strokeWidth={stroke}
        />
        {total > 0 &&
          items.map((item, index) => {
            if (item.value <= 0) return null
            const length = (item.value / total) * circumference
            const dash = Math.max(0, length - gap)
            const element = (
              <circle
                key={item.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color ?? seriesColors[index % seriesColors.length]}
                strokeWidth={hover === item.label ? stroke + 4 : stroke}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseEnter={() => setHover(item.label)}
                onMouseLeave={() => setHover(null)}
                style={{ transition: 'stroke-width 120ms' }}
              />
            )
            offset += length
            return element
          })}
        <text
          x="50%"
          y="47%"
          textAnchor="middle"
          className="fill-[#1f2433] text-[22px] font-extrabold"
        >
          {format(active ? active.value : total)}
        </text>
        <text x="50%" y="62%" textAnchor="middle" className="fill-[#6b7080] text-[10px] font-bold">
          {active ? active.label : (centerLabel ?? 'Tổng')}
        </text>
      </svg>
      <ul className="min-w-[13rem] flex-1 space-y-1.5 text-xs">
        {items.map((item, index) => (
          <li
            key={item.label}
            className={`flex items-center justify-between gap-3 rounded-md px-1.5 py-0.5 ${hover === item.label ? 'bg-[#f1f6fd]' : ''}`}
            onMouseEnter={() => setHover(item.label)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm"
                style={{ background: item.color ?? seriesColors[index % seriesColors.length] }}
              />
              <span className="truncate font-bold text-[#3b4152]">{item.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-[#1f2433]">
              <strong>{format(item.value)}</strong>
              <span className="ml-1.5 text-[#8a90a0]">
                {total ? Math.round((item.value / total) * 100) : 0}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Vertical bars over an ordered dimension (e.g. days), one series, hover tooltip. */
export function ColumnChart({
  items,
  height = 160,
  format = formatNumber,
  color = '#034ea2',
  emptyLabel = 'Không có hoạt động trong giai đoạn này',
}: {
  items: ChartDatum[]
  height?: number
  format?: (value: number) => string
  color?: string
  emptyLabel?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(0, ...items.map((item) => item.value))
  if (!items.length) return <p className="py-6 text-center text-xs text-[#8a90a0]">{emptyLabel}</p>
  const niceMax = max === 0 ? 1 : niceCeil(max)
  const ticks = [0, niceMax / 2, niceMax]
  return (
    <div>
      <div className="relative flex gap-2" style={{ height }}>
        <div className="flex w-9 shrink-0 flex-col justify-between text-right text-[10px] tabular-nums text-[#8a90a0]">
          {[...ticks].reverse().map((tick) => (
            <span key={tick} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {formatCompact(tick)}
            </span>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-[2px] border-b border-[#d5dbe6]">
          {ticks.slice(1).map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#eef1f6]"
              style={{ bottom: `${(tick / niceMax) * 100}%` }}
            />
          ))}
          {items.map((item, index) => (
            <div
              key={item.label}
              className="relative flex h-full flex-1 items-end"
              onMouseEnter={() => setHover(index)}
              onMouseLeave={() => setHover(null)}
            >
              <div
                className="w-full rounded-t-[4px] transition-[height] duration-500"
                style={{
                  height: `${(item.value / niceMax) * 100}%`,
                  minHeight: item.value > 0 ? 2 : 0,
                  background: item.color ?? color,
                  opacity: hover === null || hover === index ? 1 : 0.45,
                }}
              />
              {hover === index && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0b1530] px-2.5 py-1.5 text-[11px] text-white shadow-lg">
                  <span className="text-white/70">{item.label}</span>{' '}
                  <strong>{format(item.value)}</strong>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="ml-11 mt-1.5 flex gap-[2px] text-[10px] text-[#8a90a0]">
        {items.map((item, index) => {
          const stride = items.length <= 7 ? 1 : Math.ceil(items.length / 5)
          const show = index % stride === 0
          return (
            <span key={item.label} className="relative flex-1 text-center">
              {show && (
                <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                  {item.label}
                </span>
              )}
            </span>
          )
        })}
      </div>
      <div className="h-3" aria-hidden="true" />
      {max === 0 && <p className="mt-2 text-center text-xs text-[#8a90a0]">{emptyLabel}</p>}
    </div>
  )
}

function niceCeil(value: number) {
  const exponent = Math.pow(10, Math.floor(Math.log10(value)))
  const fraction = value / exponent
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10
  return nice * exponent
}

/** Stacked single bar showing proportion across statuses, with a labelled legend. */
export function StackedBar({
  items,
  format = formatNumber,
}: {
  items: ChartDatum[]
  format?: (value: number) => string
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  return (
    <div>
      <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-[#eef1f6]">
        {total > 0 &&
          items
            .filter((item) => item.value > 0)
            .map((item, index) => (
              <div
                key={item.label}
                title={`${item.label}: ${format(item.value)}`}
                style={{
                  width: `${(item.value / total) * 100}%`,
                  background: item.color ?? seriesColors[index % seriesColors.length],
                }}
              />
            ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        {items.map((item, index) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-sm"
              style={{ background: item.color ?? seriesColors[index % seriesColors.length] }}
            />
            <span className="text-[#6b7080]">{item.label}</span>
            <strong className="tabular-nums text-[#1f2433]">{format(item.value)}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Status counts → chart data with reserved status colors. */
export function statusDatums(counts: Record<string, number>, order?: string[]): ChartDatum[] {
  const keys = order ?? Object.keys(counts)
  return keys.map((key) => ({
    label: statusLabel(key),
    value: counts[key] ?? 0,
    color: statusColors[statusTone(key)],
  }))
}

/* -------------------------------------------------------- detail helpers */

export function DetailList({ items }: { items: Array<[string, ReactNode]> }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[11px] font-extrabold uppercase tracking-wider text-[#8a90a0]">
            {label}
          </dt>
          <dd className="mt-1 break-words text-sm text-[#1f2433]">{value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[11px] text-[#6b7080]">{children}</span>
}
