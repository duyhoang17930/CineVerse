import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminCinemaPricingRules,
  listAdminCinemaSchedules,
  readAdminCinemaSchedule,
  type AdminCinemaPricingSummary,
  type AdminCinemaScheduleSummary,
  type CatalogMovieStatus,
} from '../../api/admin'

const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CinemaPlanningWorkspace({
  area,
  scheduleId,
}: {
  area: 'schedules' | 'pricing'
  scheduleId?: string
}) {
  if (scheduleId) return <ScheduleDetail scheduleId={scheduleId} />
  return area === 'schedules' ? <ScheduleQueue /> : <PricingQueue />
}

function ScheduleQueue() {
  const [date, setDate] = useState(localDateInputValue())
  const [citySlugInput, setCitySlugInput] = useState('')
  const [venueSlugInput, setVenueSlugInput] = useState('')
  const [movieSlugInput, setMovieSlugInput] = useState('')
  const [citySlug, setCitySlug] = useState('')
  const [venueSlug, setVenueSlug] = useState('')
  const [movieSlug, setMovieSlug] = useState('')
  const [status, setStatus] = useState<CatalogMovieStatus | ''>('')
  const [salesState, setSalesState] = useState<'' | 'open' | 'closed' | 'cancelled'>('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [rows, setRows] = useState<AdminCinemaScheduleSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminCinemaSchedules({
      date,
      limit: 20,
      ...(citySlug ? { citySlug } : {}),
      ...(venueSlug ? { venueSlug } : {}),
      ...(movieSlug ? { movieSlug } : {}),
      ...(status ? { status } : {}),
      ...(salesState ? { salesState } : {}),
      ...(cursor ? { cursor } : {}),
    })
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
          reason instanceof PublicApiError ? reason.message : 'Schedules could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [date, citySlug, venueSlug, movieSlug, status, salesState, cursor, reloadKey])

  function resetPaging() {
    setCursor(undefined)
    setPreviousCursors([])
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCitySlug(citySlugInput.trim().toLowerCase())
    setVenueSlug(venueSlugInput.trim().toLowerCase())
    setMovieSlug(movieSlugInput.trim().toLowerCase())
    resetPaging()
  }

  return (
    <section aria-labelledby="schedules-heading">
      <PlanningHeader area="schedules" />
      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submit}>
        <label className="text-xs font-bold">
          Local show date
          <input
            className="mt-1.5 block h-10 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
            type="date"
            required
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              resetPaging()
            }}
          />
        </label>
        <SlugInput label="City slug" value={citySlugInput} onChange={setCitySlugInput} />
        <SlugInput label="Venue slug" value={venueSlugInput} onChange={setVenueSlugInput} />
        <SlugInput label="Movie slug" value={movieSlugInput} onChange={setMovieSlugInput} />
        <label className="text-xs font-bold">
          Publication
          <select
            className="mt-1.5 block h-10 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CatalogMovieStatus | '')
              resetPaging()
            }}
          >
            <option value="">All states</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Sales state
          <select
            className="mt-1.5 block h-10 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
            value={salesState}
            onChange={(event) => {
              setSalesState(event.target.value as typeof salesState)
              resetPaging()
            }}
          >
            <option value="">All states</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Search
        </button>
      </form>
      {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Sessions</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading sessions…' : `${rows.length} records on this page`}
          </p>
        </div>
        {loading ? (
          <Loading label="Loading schedules…" />
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-4 py-3">Time and movie</th>
                  <th className="px-4 py-3">Cinema</th>
                  <th className="px-4 py-3">Auditorium</th>
                  <th className="px-4 py-3">Workflow</th>
                  <th className="px-4 py-3">Sales</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-4 py-4">
                      <a
                        href={`/admin/cinema/schedules/${encodeURIComponent(row.id)}`}
                        className="font-bold text-[#c85d08] hover:underline"
                      >
                        {formatTime(row.startsAt, row.timezone)}
                      </a>
                      <p className="mt-1 text-xs text-[#777781]">
                        {row.movieSlug} · v{row.version}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {row.venueName}
                      <p className="mt-1 text-[10px] text-[#85858e]">{row.cityName}</p>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {row.auditoriumCode} · {row.formatSlug}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-4 text-xs font-bold">{statusLabel(row.salesState)}</td>
                    <td className="px-4 py-4 text-right">
                      <a
                        href={`/admin/cinema/schedules/${encodeURIComponent(row.id)}`}
                        className="text-xs font-extrabold text-[#c85d08] hover:underline"
                      >
                        Inspect
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No sessions found" body="Try another date or filter." />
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
    </section>
  )
}

function PricingQueue() {
  const [venueInput, setVenueInput] = useState('')
  const [venueSlug, setVenueSlug] = useState('')
  const [queryInput, setQueryInput] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<CatalogMovieStatus | ''>('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [rows, setRows] = useState<AdminCinemaPricingSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminCinemaPricingRules({
      limit: 20,
      ...(venueSlug ? { venueSlug } : {}),
      ...(query ? { q: query } : {}),
      ...(status ? { status } : {}),
      ...(cursor ? { cursor } : {}),
    })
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
          reason instanceof PublicApiError ? reason.message : 'Pricing rules could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [venueSlug, query, status, cursor, reloadKey])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setVenueSlug(venueInput.trim().toLowerCase())
    setQuery(queryInput.trim())
    setCursor(undefined)
    setPreviousCursors([])
  }
  return (
    <section aria-labelledby="pricing-heading">
      <PlanningHeader area="pricing" />
      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submit}>
        <SlugInput label="Venue slug" value={venueInput} onChange={setVenueInput} />
        <label className="text-xs font-bold">
          Search ticket class
          <input
            className="mt-1.5 block h-10 w-64 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <label className="text-xs font-bold">
          Publication
          <select
            className="mt-1.5 block h-10 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CatalogMovieStatus | '')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="">All states</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Search
        </button>
      </form>
      {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Versioned pricing rules</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading rules…' : `${rows.length} records on this page`}
          </p>
        </div>
        {loading ? (
          <Loading label="Loading pricing rules…" />
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-4 py-3">Venue</th>
                  <th className="px-4 py-3">Ticket class</th>
                  <th className="px-4 py-3">Rule window</th>
                  <th className="px-4 py-3">Price and fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-4">
                      {row.venueName}
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">{row.venueSlug}</p>
                    </td>
                    <td className="px-4 py-4">
                      {row.ticketClassLabel}
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {row.ticketClassSlug}
                        {row.formatSlug ? ` · ${row.formatSlug}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {weekday(row.dayOfWeek)} · {row.startsLocalTime.slice(0, 5)}–
                      {row.endsLocalTime.slice(0, 5)}
                      <p className="mt-1 text-[10px] text-[#85858e]">
                        {row.validFrom}
                        {row.validUntil ? ` to ${row.validUntil}` : ' onward'}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs font-bold">
                      {money(row.amount, row.currency)}
                      <p className="mt-1 text-[10px] font-medium text-[#85858e]">
                        Fee {money(row.feeAmount, row.currency)}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-4 text-xs">
                      v{row.version}
                      <p className="mt-1 text-[10px] text-[#85858e]">Priority {row.priority}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No pricing rules found"
            body="Try another venue or ticket class filter."
          />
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
    </section>
  )
}

function ScheduleDetail({ scheduleId }: { scheduleId: string }) {
  const [schedule, setSchedule] = useState<AdminCinemaScheduleSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminCinemaSchedule(scheduleId)
      .then((result) => {
        if (active) setSchedule(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setSchedule(null)
        setError(
          reason instanceof PublicApiError ? reason.message : 'The session could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [scheduleId, reloadKey])
  return (
    <section aria-labelledby="schedule-detail-heading">
      <a
        href="/admin/cinema/schedules"
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to schedules
      </a>
      {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
      {loading ? (
        <Loading label="Loading session…" />
      ) : !schedule ? (
        <EmptyState
          title="Session unavailable"
          body="The record may have been removed or your access may have changed."
        />
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
                {schedule.cityName} · {schedule.timezone}
              </p>
              <h1 id="schedule-detail-heading" className="mt-2 text-2xl font-black">
                {schedule.movieSlug}
              </h1>
              <p className="mt-2 text-xs text-[#777781]">
                Session v{schedule.version} · {schedule.id}
              </p>
            </div>
            <StatusBadge status={schedule.status} />
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold">Schedule details</h2>
              <dl className="mt-4 space-y-3 text-xs">
                <InfoRow label="Starts" value={formatTime(schedule.startsAt, schedule.timezone)} />
                <InfoRow label="Ends" value={formatTime(schedule.endsAt, schedule.timezone)} />
                <InfoRow label="Venue" value={`${schedule.venueName} (${schedule.venueSlug})`} />
                <InfoRow
                  label="Auditorium"
                  value={`${schedule.auditoriumCode} · ${schedule.formatSlug}`}
                />
                <InfoRow label="Seat layout version" value={`v${schedule.layoutVersion}`} />
                <InfoRow label="Sales state" value={statusLabel(schedule.salesState)} />
              </dl>
            </section>
            <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold">Source and publication</h2>
              <dl className="mt-4 space-y-3 text-xs">
                <InfoRow label="Owner" value={schedule.sourceOwner || 'Not recorded'} />
                <InfoRow label="Reference" value={schedule.sourceReference || 'Not recorded'} />
                <InfoRow
                  label="Published"
                  value={schedule.publishedAt ? formatDate(schedule.publishedAt) : 'Not published'}
                />
                <InfoRow label="Created" value={formatDate(schedule.createdAt)} />
                <InfoRow label="Updated" value={formatDate(schedule.updatedAt)} />
              </dl>
            </section>
          </div>
          <p className="mt-5 rounded-2xl border border-[#ead9c8] bg-[#fffaf5] p-5 text-xs leading-5 text-[#6d6d77]">
            Schedule transitions and pricing changes remain with the Cinema owner workflow.
          </p>
        </>
      )}
    </section>
  )
}

function PlanningHeader({ area }: { area: 'schedules' | 'pricing' }) {
  const schedules = area === 'schedules'
  return (
    <div>
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
        Cinema operations
      </p>
      <h1
        id={schedules ? 'schedules-heading' : 'pricing-heading'}
        className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
      >
        {schedules ? 'Schedules' : 'Ticket pricing'}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
        {schedules
          ? 'Inspect session schedules, sales state, venue, and layout snapshots across publication states.'
          : 'Inspect immutable ticket pricing versions, effective windows, and priority.'}{' '}
        Records are read-only in this console.
      </p>
      <nav className="mt-4 flex gap-4 border-b border-[#e4e4e8] pb-3" aria-label="Cinema planning">
        <a
          href="/admin/cinema/schedules"
          aria-current={schedules ? 'page' : undefined}
          className={`text-xs font-extrabold ${schedules ? 'text-[#c85d08]' : 'text-[#777781] hover:text-[#c85d08]'}`}
        >
          Schedules
        </a>
        <a
          href="/admin/cinema/pricing"
          aria-current={!schedules ? 'page' : undefined}
          className={`text-xs font-extrabold ${!schedules ? 'text-[#c85d08]' : 'text-[#777781] hover:text-[#c85d08]'}`}
        >
          Ticket pricing
        </a>
      </nav>
    </div>
  )
}

function SlugInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="text-xs font-bold">
      {label}
      <input
        className="mt-1.5 block h-10 w-40 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm"
        maxLength={120}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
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

function StatusBadge({ status }: { status: CatalogMovieStatus }) {
  return (
    <span className="inline-flex rounded-full bg-[#f2f2f4] px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#666671]">
      {statusLabel(status)}
    </span>
  )
}
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[#f0f0f2] pb-3 last:border-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-3">
      <dt className="text-[#85858e]">{label}</dt>
      <dd className="break-all text-left font-semibold text-[#4d4d57] sm:text-right">{value}</dd>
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
function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div
      className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      <span>{error}</span>
      <button className="font-extrabold underline" onClick={retry}>
        Try again
      </button>
    </div>
  )
}
function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-sm font-bold">{title}</p>
      <p className="mt-1 text-xs text-[#777781]">{body}</p>
    </div>
  )
}
function statusLabel(value: string): string {
  return value.replaceAll('_', ' ')
}
function weekday(day: number): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, 7 + day)),
  )
}
function localDateInputValue(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function formatTime(value: string, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: timezone,
  }).format(new Date(value))
}
function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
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
