import { useEffect, useState } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminBookingConcessions,
  listAdminBookingPromotions,
  type AdminBookingConcession,
  type AdminBookingPromotion,
} from '../../api/admin'

type OfferKind = 'concessions' | 'promotions'

export function BookingOffersWorkspace() {
  const [kind, setKind] = useState<OfferKind>('concessions')
  const [locale, setLocale] = useState('vi')
  return (
    <section aria-labelledby="booking-offers-heading">
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
        Booking operations
      </p>
      <h1
        id="booking-offers-heading"
        className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
      >
        Offers and concessions
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
        Inspect currently published concession prices and active promotion terms. Unpublished offers
        and member order details remain unavailable in this workspace.
      </p>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <nav className="flex gap-4 border-b border-[#e4e4e8] pb-3" aria-label="Offer records">
          <button
            type="button"
            aria-current={kind === 'concessions' ? 'page' : undefined}
            className={`text-xs font-extrabold ${kind === 'concessions' ? 'text-[#c85d08]' : 'text-[#777781] hover:text-[#c85d08]'}`}
            onClick={() => setKind('concessions')}
          >
            Concessions
          </button>
          <button
            type="button"
            aria-current={kind === 'promotions' ? 'page' : undefined}
            className={`text-xs font-extrabold ${kind === 'promotions' ? 'text-[#c85d08]' : 'text-[#777781] hover:text-[#c85d08]'}`}
            onClick={() => setKind('promotions')}
          >
            Promotions
          </button>
        </nav>
        <label className="text-xs font-bold">
          Locale
          <select
            className="mt-1.5 block h-10 min-w-32 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={locale}
            onChange={(event) => setLocale(event.target.value)}
          >
            <option value="vi">Vietnamese (vi)</option>
            <option value="en">English (en)</option>
          </select>
        </label>
      </div>
      {kind === 'concessions' ? (
        <ConcessionQueue locale={locale} key={`concessions-${locale}`} />
      ) : (
        <PromotionQueue locale={locale} key={`promotions-${locale}`} />
      )}
    </section>
  )
}

function ConcessionQueue({ locale }: { locale: string }) {
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [rows, setRows] = useState<AdminBookingConcession[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminBookingConcessions({ locale, limit: 20, ...(cursor ? { cursor } : {}) })
      .then((result) => {
        if (active) {
          setRows(result.data)
          setNextCursor(result.page.nextCursor)
        }
      })
      .catch((reason: unknown) => {
        if (!active) return
        setRows([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Concession prices could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [locale, cursor, reloadKey])

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
        <p className="text-sm font-extrabold">Published concession prices</p>
        <p className="text-xs text-[#777781]" aria-live="polite">
          {loading ? 'Loading prices…' : `${rows.length} records on this page`}
        </p>
      </div>
      {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
      {loading ? (
        <Loading label="Loading concession prices…" />
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
              <tr>
                <th className="px-5 py-3">Item</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Validity</th>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ededf0]">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-4">
                    <p className="font-bold">{row.label}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                      {row.code} · {row.locale}
                    </p>
                  </td>
                  <td className="px-5 py-4 font-bold">{money(row.amount, row.currency)}</td>
                  <td className="px-5 py-4 text-xs">
                    {formatDate(row.validFrom)}
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      {row.validUntil ? `Until ${formatDate(row.validUntil)}` : 'No end date'}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    v{row.version}
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      Published {formatDate(row.publishedAt)}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    {row.sourceOwner || 'Owner not recorded'}
                    <p
                      className="mt-1 max-w-56 truncate text-[10px] text-[#85858e]"
                      title={row.sourceReference || undefined}
                    >
                      {row.sourceReference || 'No source reference'}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState />
      )}
      <Pagination
        loading={loading}
        cursor={cursor}
        nextCursor={nextCursor}
        previousCursors={previousCursors}
        setCursor={setCursor}
        setPreviousCursors={setPreviousCursors}
      />
    </div>
  )
}

function PromotionQueue({ locale }: { locale: string }) {
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [rows, setRows] = useState<AdminBookingPromotion[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminBookingPromotions({ locale, limit: 20, ...(cursor ? { cursor } : {}) })
      .then((result) => {
        if (active) {
          setRows(result.data)
          setNextCursor(result.page.nextCursor)
        }
      })
      .catch((reason: unknown) => {
        if (!active) return
        setRows([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Active promotions could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [locale, cursor, reloadKey])

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
        <p className="text-sm font-extrabold">Active published promotions</p>
        <p className="text-xs text-[#777781]" aria-live="polite">
          {loading ? 'Loading promotions…' : `${rows.length} records on this page`}
        </p>
      </div>
      {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
      {loading ? (
        <Loading label="Loading active promotions…" />
      ) : rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
              <tr>
                <th className="px-5 py-3">Promotion</th>
                <th className="px-5 py-3">Discount</th>
                <th className="px-5 py-3">Eligibility</th>
                <th className="px-5 py-3">Usage</th>
                <th className="px-5 py-3">Validity</th>
                <th className="px-5 py-3">Funding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ededf0]">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-4">
                    <p className="font-bold">{row.label}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                      {row.locale} · v{row.version}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs font-bold">
                    {discountLabel(row)}
                    <p className="mt-1 text-[10px] font-medium text-[#85858e]">
                      Maximum {money(row.maximumDiscount, row.currency)}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    Minimum ticket subtotal
                    <p className="mt-1 font-bold">
                      {money(row.minimumTicketSubtotal, row.currency)}
                    </p>
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      Max per member: {row.maximumPerMember}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    {row.reservationCount + row.redemptionCount} / {row.maximumRedemptions}
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      {row.reservationCount} reserved · {row.redemptionCount} redeemed
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    {formatDate(row.validFrom)}
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      {row.validUntil ? `Until ${formatDate(row.validUntil)}` : 'No end date'}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs">
                    {row.fundingOwner || 'Not recorded'}
                    <p className="mt-1 text-[10px] text-[#85858e]">
                      {row.sourceOwner || 'Owner not recorded'}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState />
      )}
      <Pagination
        loading={loading}
        cursor={cursor}
        nextCursor={nextCursor}
        previousCursors={previousCursors}
        setCursor={setCursor}
        setPreviousCursors={setPreviousCursors}
      />
    </div>
  )
}

function Pagination({
  loading,
  cursor,
  nextCursor,
  previousCursors,
  setCursor,
  setPreviousCursors,
}: {
  loading: boolean
  cursor: string | undefined
  nextCursor: string | null
  previousCursors: Array<string | undefined>
  setCursor: (cursor: string | undefined) => void
  setPreviousCursors: (cursors: Array<string | undefined>) => void
}) {
  return (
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
function Loading({ label }: { label: string }) {
  return (
    <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
      {label}
    </p>
  )
}
function EmptyState() {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-sm font-bold">No active records found</p>
      <p className="mt-1 text-xs text-[#777781]">
        There are no currently published records for this locale.
      </p>
    </div>
  )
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
function discountLabel(row: AdminBookingPromotion): string {
  return row.discountType === 'fixed'
    ? money(row.discountValue, row.currency)
    : `${(Number(row.discountValue) / 100).toLocaleString()}%`
}
function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
