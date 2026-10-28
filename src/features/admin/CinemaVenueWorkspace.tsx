import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminCinemaVenues,
  readAdminCinemaVenue,
  type AdminCinemaVenueDetail,
  type AdminCinemaVenueSummary,
  type CatalogMovieStatus,
} from '../../api/admin'

const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CinemaVenueWorkspace({ venueId }: { venueId?: string }) {
  return venueId ? <VenueDetailView venueId={venueId} /> : <VenueQueue />
}

function VenueQueue() {
  const [queryInput, setQueryInput] = useState('')
  const [query, setQuery] = useState('')
  const [cityInput, setCityInput] = useState('')
  const [citySlug, setCitySlug] = useState('')
  const [status, setStatus] = useState<CatalogMovieStatus | ''>('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [venues, setVenues] = useState<AdminCinemaVenueSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminCinemaVenues({
      limit: 20,
      ...(citySlug ? { citySlug } : {}),
      ...(status ? { status } : {}),
      ...(query ? { q: query } : {}),
      ...(cursor ? { cursor } : {}),
    })
      .then((result) => {
        if (!active) return
        setVenues(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setVenues([])
        setNextCursor(null)
        setError(reason instanceof PublicApiError ? reason.message : 'Venue records could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [citySlug, status, query, cursor, reloadKey])

  function resetPaging() {
    setCursor(undefined)
    setPreviousCursors([])
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(queryInput.trim())
    setCitySlug(cityInput.trim().toLowerCase())
    resetPaging()
  }

  return (
    <section aria-labelledby="venues-heading">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">Cinema operations</p>
        <h1 id="venues-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Venue records</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
          Inspect cities, venue contacts, facilities, auditoriums, and layout versions across workflow states. Records are read-only here.
        </p>
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Search venue or city
          <input
            className="mt-1.5 block h-10 w-64 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <label className="text-xs font-bold">
          City slug
          <input
            className="mt-1.5 block h-10 w-48 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            maxLength={120}
            value={cityInput}
            onChange={(event) => setCityInput(event.target.value)}
          />
        </label>
        <label className="text-xs font-bold">
          Publication status
          <select
            className="mt-1.5 block h-10 min-w-44 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={status}
            onChange={(event) => { setStatus(event.target.value as CatalogMovieStatus | ''); resetPaging() }}
          >
            <option value="">All states</option>
            {statuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
          </select>
        </label>
        <button className="admin-button admin-button-primary" type="submit">Search</button>
        {(query || citySlug || status) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => { setQuery(''); setQueryInput(''); setCitySlug(''); setCityInput(''); setStatus(''); resetPaging() }}
          >Clear filters</button>
        )}
      </form>

      {error && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Cinema venues</p>
          <p className="text-xs text-[#777781]" aria-live="polite">{loading ? 'Loading venues…' : `${venues.length} records on this page`}</p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">Loading venue records…</p>
        ) : venues.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3 font-black">Venue</th>
                  <th className="px-5 py-3 font-black">City</th>
                  <th className="px-5 py-3 font-black">Status</th>
                  <th className="px-5 py-3 font-black">Updated</th>
                  <th className="px-5 py-3"><span className="sr-only">Inspect venue</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {venues.map((venue) => (
                  <tr key={venue.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a href={`/admin/cinema/venues/${encodeURIComponent(venue.id)}`} className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]">{venue.name}</a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">{venue.slug}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{venue.cityName}<p className="mt-1 font-mono text-[10px] text-[#85858e]">{venue.citySlug}</p></td>
                    <td className="px-5 py-4"><StatusBadge status={venue.status} /></td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{formatDate(venue.updatedAt)}</td>
                    <td className="px-5 py-4 text-right"><a href={`/admin/cinema/venues/${encodeURIComponent(venue.id)}`} className="text-xs font-extrabold text-[#c85d08] hover:underline">Inspect</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No venue records found</p>
            <p className="mt-1 text-xs text-[#777781]">Try another search term or publication state.</p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#ededf0] px-5 py-3">
          <button className="admin-button admin-button-secondary" disabled={loading || previousCursors.length === 0} onClick={() => { const previous = [...previousCursors]; setCursor(previous.pop()); setPreviousCursors(previous) }}>Previous</button>
          <button className="admin-button admin-button-secondary" disabled={loading || !nextCursor} onClick={() => { if (nextCursor) { setPreviousCursors((items) => [...items, cursor]); setCursor(nextCursor) } }}>Next page</button>
        </div>
      </div>
    </section>
  )
}

function VenueDetailView({ venueId }: { venueId: string }) {
  const [venue, setVenue] = useState<AdminCinemaVenueDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminCinemaVenue(venueId)
      .then((result) => { if (active) setVenue(result.data) })
      .catch((reason: unknown) => {
        if (!active) return
        setVenue(null)
        setError(reason instanceof PublicApiError ? reason.message : 'The venue record could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [venueId, reloadKey])

  return (
    <section aria-labelledby="venue-detail-heading">
      <a href="/admin/cinema/venues" className="text-xs font-extrabold text-[#c85d08] hover:underline">← Back to venues</a>
      {error && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert"><span>{error}</span><button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button></div>}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">Loading venue record…</p>
      ) : !venue ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center"><h1 id="venue-detail-heading" className="text-lg font-black">Record unavailable</h1><p className="mt-2 text-sm text-[#777781]">The venue may have been removed or your access may have changed.</p></div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">{venue.cityName} · {venue.city.timezone}</p><h1 id="venue-detail-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{venue.name}</h1><p className="mt-2 font-mono text-xs text-[#777781]">{venue.slug} · {venue.citySlug}</p></div>
            <StatusBadge status={venue.status} />
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Venue details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Address" value={venue.address} />
                  <InfoRow label="Phone" value={venue.phone || 'Not recorded'} />
                  <InfoRow label="Website" value={venue.websiteUrl || 'Not recorded'} />
                  <InfoRow label="City status" value={statusLabel(venue.city.status)} />
                  <InfoRow label="Country" value={venue.city.countryCode} />
                </dl>
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Facilities and contacts</h2>
                {venue.facilities.length ? <ul className="mt-4 flex flex-wrap gap-2">{venue.facilities.map((facility) => <li key={facility.slug} className="rounded-full bg-[#f4f4f6] px-3 py-1.5 text-xs font-semibold">{facility.name}</li>)}</ul> : <p className="mt-3 text-xs text-[#777781]">No facilities recorded.</p>}
                {venue.contacts.length ? <dl className="mt-5 divide-y divide-[#ededf0]">{venue.contacts.map((contact, index) => <InfoRow key={`${contact.kind}-${index}`} label={`${contact.kind}: ${contact.label}`} value={contact.value} />)}</dl> : <p className="mt-4 text-xs text-[#777781]">No additional contacts recorded.</p>}
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-extrabold">Auditoriums and layout versions</h2><span className="text-xs text-[#777781]">{venue.auditoriums.length} auditoriums</span></div>
                {venue.auditoriums.length ? <div className="mt-4 space-y-3">{venue.auditoriums.map((auditorium) => <article key={auditorium.id} className="rounded-xl border border-[#ededf0] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-bold">{auditorium.name}</h3><p className="mt-1 font-mono text-[10px] text-[#85858e]">{auditorium.code}</p></div><StatusBadge status={auditorium.status} /></div>{auditorium.layouts.length ? <div className="mt-3 space-y-2">{auditorium.layouts.map((layout) => <div key={layout.version} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0f0f2] pt-2 text-xs"><span className="font-semibold">Layout v{layout.version} · {layout.seatCount} seats</span><span className="text-[#777781]">{statusLabel(layout.status)}{layout.publishedAt ? ` · published ${formatDate(layout.publishedAt)}` : ''}</span></div>)}</div> : <p className="mt-3 text-xs text-[#777781]">No layout versions recorded.</p>}</article>)}</div> : <p className="mt-3 text-xs text-[#777781]">No auditoriums recorded.</p>}
              </section>
            </div>
            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm"><h2 className="text-sm font-extrabold">Publication details</h2><dl className="mt-4 space-y-3 text-xs"><InfoRow label="Published" value={venue.publishedAt ? formatDate(venue.publishedAt) : 'Not published'} /><InfoRow label="Created" value={formatDate(venue.createdAt)} /><InfoRow label="Updated" value={formatDate(venue.updatedAt)} /><InfoRow label="Owner" value={venue.sourceOwner || 'Not recorded'} /><InfoRow label="Reference" value={venue.sourceReference || 'Not recorded'} /></dl></section>
              <section className="rounded-2xl border border-[#ead9c8] bg-[#fffaf5] p-5"><h2 className="text-xs font-extrabold">Owner workflow required</h2><p className="mt-2 text-xs leading-5 text-[#6d6d77]">Venue, auditorium, and seat layout changes remain with the Cinema owner workflow.</p></section>
            </aside>
          </div>
        </>
      )}
    </section>
  )
}

function StatusBadge({ status }: { status: CatalogMovieStatus }) {
  return <span className="inline-flex rounded-full bg-[#f2f2f4] px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#666671]">{statusLabel(status)}</span>
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-col gap-1 border-b border-[#f0f0f2] pb-3 last:border-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-3"><dt className="text-[#85858e]">{label}</dt><dd className="break-all text-left font-semibold text-[#4d4d57] sm:text-right">{value}</dd></div>
}

function statusLabel(status: string): string {
  return status.replaceAll('_', ' ')
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
