import { useEffect, useState } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminPaymentAttempts,
  readAdminPaymentAttempt,
  type AdminPaymentAttempt,
  type AdminPaymentAttemptStatus,
} from '../../api/admin'

const statusOptions: Array<{ value: AdminPaymentAttemptStatus; label: string }> = [
  { value: 'provider_unconfigured', label: 'Provider unconfigured' },
  { value: 'pending', label: 'Pending' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'late_success', label: 'Late success' },
  { value: 'refund_pending', label: 'Refund pending' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'reconciliation_required', label: 'Reconciliation required' },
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
            : 'Payment attempts could not be loaded.',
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
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
        Finance operations
      </p>
      <h1
        id="payment-attempts-heading"
        className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
      >
        Payment review
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
        Review redacted payment attempt amounts and states. Provider execution, refunds, and
        settlement controls are unavailable.
      </p>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#e4e4e8] bg-white p-4 shadow-sm sm:p-5">
        <label className="text-xs font-bold">
          Attempt status
          <select
            className="mt-1.5 block h-10 min-w-56 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminPaymentAttemptStatus | '')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="">All statuses</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-[#777781]" aria-live="polite">
          {loading ? 'Loading attempts…' : `${attempts.length} records on this page`}
        </p>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Payment attempts</p>
        </div>
        {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
            Loading payment attempts…
          </p>
        ) : attempts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3">Attempt</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/payments/attempts/${encodeURIComponent(attempt.id)}`}
                        className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]"
                      >
                        Attempt {attempt.attemptNumber}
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
            <p className="text-sm font-bold">No payment attempts found</p>
            <p className="mt-1 text-xs text-[#777781]">
              Try another status filter or check again later.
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
            Previous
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
            Next page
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
            : 'Payment attempt details could not be loaded.',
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
      <p className="py-12 text-center text-sm text-[#777781]" role="status">
        Loading payment attempt…
      </p>
    )
  }
  if (error || !attempt) {
    return (
      <div>
        <a
          href="/admin/payments/attempts"
          className="text-xs font-extrabold text-[#c85d08] hover:underline"
        >
          ← Back to payment attempts
        </a>
        <div
          className="mt-5 rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-700"
          role="alert"
        >
          {error || 'The payment attempt was not found.'}
        </div>
      </div>
    )
  }

  return (
    <section aria-labelledby="payment-attempt-heading">
      <a
        href="/admin/payments/attempts"
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to payment attempts
      </a>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
            Payment attempt
          </p>
          <h1
            id="payment-attempt-heading"
            className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
          >
            Attempt {attempt.attemptNumber}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#777781]">{attempt.id}</p>
        </div>
        <StatusBadge status={attempt.status} />
      </div>
      <div className="mt-5 rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-sm font-extrabold">Attempt summary</h2>
        <dl className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <DetailField label="Amount" value={money(attempt.amount, attempt.currency)} />
          <DetailField label="Currency" value={attempt.currency} />
          <DetailField label="Status" value={statusLabel(attempt.status)} />
          <DetailField label="Created" value={formatDate(attempt.createdAt)} />
          <DetailField label="Last updated" value={formatDate(attempt.updatedAt)} />
          <DetailField
            label="Expires"
            value={attempt.expiresAt ? formatDate(attempt.expiresAt) : 'No expiry'}
          />
        </dl>
      </div>
      <p className="mt-4 text-xs text-[#777781]">
        Payment attempts are read-only here. Provider references and payment actions are not
        available.
      </p>
    </section>
  )
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold text-[#777781]">{label}</dt>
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
        Try again
      </button>
    </div>
  )
}

function statusLabel(status: AdminPaymentAttemptStatus): string {
  return statusOptions.find((option) => option.value === status)?.label ?? status
}

function money(value: string, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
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
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
