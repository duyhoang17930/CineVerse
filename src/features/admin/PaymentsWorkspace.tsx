import { useEffect, useState } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminPaymentAttempts,
  readAdminPaymentAttempt,
  type AdminPaymentAttempt,
  type AdminPaymentAttemptStatus,
} from '../../api/admin'

const statusOptions: Array<{ value: AdminPaymentAttemptStatus; label: string }> = [
  { value: 'provider_unconfigured', label: 'Chưa cấu hình cổng thanh toán' },
  { value: 'pending', label: 'Đang chờ' },
  { value: 'succeeded', label: 'Thành công' },
  { value: 'failed', label: 'Thất bại' },
  { value: 'cancelled', label: 'Đã hủy' },
  { value: 'late_success', label: 'Thành công muộn' },
  { value: 'refund_pending', label: 'Chờ hoàn tiền' },
  { value: 'refunded', label: 'Đã hoàn tiền' },
  { value: 'reconciliation_required', label: 'Cần đối soát' },
]

export function PaymentsWorkspace({ attemptId }: { attemptId?: string }) {
  return attemptId ? <PaymentAttemptDetail attemptId={attemptId} /> : <PaymentAttemptQueue />
}

function PaymentAttemptQueue() {
  const [status, setStatus] = useState<AdminPaymentAttemptStatus | ''>('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [attempts, setAttempts] = useState<AdminPaymentAttempt[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminPaymentAttempts({
      limit: 20,
      ...(status ? { status } : {}),
      ...(cursor ? { cursor } : {}),
    })
      .then((result) => {
        if (!active) return
        setAttempts(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setAttempts([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Không thể tải danh sách giao dịch thanh toán.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [status, cursor, reloadKey])

  return (
    <section aria-labelledby="payment-attempts-heading">
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
        Vận hành tài chính
      </p>
      <h1
        id="payment-attempts-heading"
        className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
      >
        Kiểm tra thanh toán
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6b7080]">
        Xem số tiền và trạng thái của các giao dịch thanh toán (đã ẩn thông tin nhạy cảm). Không hỗ trợ
        thao tác với cổng thanh toán, hoàn tiền hay quyết toán tại đây.
      </p>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#e3e7ef] bg-white p-4 shadow-sm sm:p-5">
        <label className="text-xs font-bold">
          Trạng thái giao dịch
          <select
            className="mt-1.5 block h-10 min-w-56 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminPaymentAttemptStatus | '')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-[#6b7080]" aria-live="polite">
          {loading ? 'Đang tải…' : `${attempts.length} giao dịch trên trang này`}
        </p>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white shadow-sm">
        <div className="border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Giao dịch thanh toán</p>
        </div>
        {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#6b7080]" role="status">
            Đang tải giao dịch thanh toán…
          </p>
        ) : attempts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#6b7080]">
                <tr>
                  <th className="px-5 py-3">Giao dịch</th>
                  <th className="px-5 py-3">Số tiền</th>
                  <th className="px-5 py-3">Trạng thái</th>
                  <th className="px-5 py-3">Ngày tạo</th>
                  <th className="px-5 py-3">Hết hạn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/payments/attempts/${encodeURIComponent(attempt.id)}`}
                        className="font-bold text-[#034ea2] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#034ea2]"
                      >
                        Lần thanh toán {attempt.attemptNumber}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">{attempt.id}</p>
                    </td>
                    <td className="px-5 py-4 font-bold">
                      {money(attempt.amount, attempt.currency)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={attempt.status} />
                    </td>
                    <td className="px-5 py-4 text-xs">{formatDate(attempt.createdAt)}</td>
                    <td className="px-5 py-4 text-xs">
                      {attempt.expiresAt ? formatDate(attempt.expiresAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">Không tìm thấy giao dịch thanh toán nào</p>
            <p className="mt-1 text-xs text-[#6b7080]">
              Hãy thử bộ lọc trạng thái khác hoặc kiểm tra lại sau.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#ededf0] px-5 py-3">
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={loading || previousCursors.length === 0}
            onClick={() => {
              const previous = [...previousCursors]
              setCursor(previous.pop())
              setPreviousCursors(previous)
            }}
          >
            Trang trước
          </button>
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={loading || !nextCursor}
            onClick={() => {
              if (nextCursor) {
                setPreviousCursors([...previousCursors, cursor])
                setCursor(nextCursor)
              }
            }}
          >
            Trang sau
          </button>
        </div>
      </div>
    </section>
  )
}

function PaymentAttemptDetail({ attemptId }: { attemptId: string }) {
  const [attempt, setAttempt] = useState<AdminPaymentAttempt | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminPaymentAttempt(attemptId)
      .then((result) => {
        if (active) setAttempt(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setAttempt(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Không thể tải chi tiết giao dịch thanh toán.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attemptId])

  if (loading) {
    return (
      <p className="py-12 text-center text-sm text-[#6b7080]" role="status">
        Đang tải giao dịch thanh toán…
      </p>
    )
  }
  if (error || !attempt) {
    return (
      <div>
        <a
          href="/admin/payments/attempts"
          className="text-xs font-extrabold text-[#034ea2] hover:underline"
        >
          ← Quay lại danh sách giao dịch
        </a>
        <div
          className="mt-5 rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-700"
          role="alert"
        >
          {error || 'Không tìm thấy giao dịch thanh toán.'}
        </div>
      </div>
    )
  }

  return (
    <section aria-labelledby="payment-attempt-heading">
      <a
        href="/admin/payments/attempts"
        className="text-xs font-extrabold text-[#034ea2] hover:underline"
      >
        ← Quay lại danh sách giao dịch
      </a>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
            Giao dịch thanh toán
          </p>
          <h1
            id="payment-attempt-heading"
            className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
          >
            Lần thanh toán {attempt.attemptNumber}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#6b7080]">{attempt.id}</p>
        </div>
        <StatusBadge status={attempt.status} />
      </div>
      <div className="mt-5 rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-extrabold">Tóm tắt giao dịch</h2>
        <dl className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <DetailField label="Số tiền" value={money(attempt.amount, attempt.currency)} />
          <DetailField label="Tiền tệ" value={attempt.currency} />
          <DetailField label="Trạng thái" value={statusLabel(attempt.status)} />
          <DetailField label="Ngày tạo" value={formatDate(attempt.createdAt)} />
          <DetailField label="Cập nhật lần cuối" value={formatDate(attempt.updatedAt)} />
          <DetailField
            label="Hết hạn"
            value={attempt.expiresAt ? formatDate(attempt.expiresAt) : 'Không có hạn'}
          />
        </dl>
      </div>
      <p className="mt-4 text-xs text-[#6b7080]">
        Giao dịch thanh toán chỉ được xem tại đây. Mã tham chiếu của cổng thanh toán và các thao tác
        thanh toán không khả dụng.
      </p>
    </section>
  )
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-[#6b7080]">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-[#282830]">{value}</dd>
    </div>
  )
}

function StatusBadge({ status }: { status: AdminPaymentAttemptStatus }) {
  const tone =
    status === 'succeeded' || status === 'refunded'
      ? 'bg-emerald-50 text-emerald-700'
      : status === 'failed' || status === 'reconciliation_required' || status === 'late_success'
        ? 'bg-amber-50 text-amber-800'
        : 'bg-[#f2f2f4] text-[#666671]'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${tone}`}>
      {statusLabel(status)}
    </span>
  )
}

function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div
      className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      <span>{error}</span>
      <button type="button" className="font-extrabold underline" onClick={retry}>
        Thử lại
      </button>
    </div>
  )
}

function statusLabel(status: AdminPaymentAttemptStatus): string {
  return statusOptions.find((option) => option.value === status)?.label ?? status
}

function money(value: string, currency: string): string {
  try {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(BigInt(value))
  } catch {
    return `${value} ${currency}`
  }
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
