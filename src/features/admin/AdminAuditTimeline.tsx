import { useEffect, useState } from 'react'
import type { AdminCatalogAuditEvent } from '@cineverse/contracts'
import { PublicApiError } from '../../api/client'
import { readAdminCatalogContentAudit, readAdminCatalogMovieAudit } from '../../api/admin'

export function CatalogAuditHistory({
  entityType,
  recordId,
  reloadKey = 0,
}: {
  entityType: 'movie' | 'content'
  recordId: string
  reloadKey?: number
}) {
  const [events, setEvents] = useState<AdminCatalogAuditEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const read = entityType === 'movie' ? readAdminCatalogMovieAudit : readAdminCatalogContentAudit
    void read(recordId)
      .then((result) => {
        if (active) setEvents(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setEvents([])
        setError(
          reason instanceof PublicApiError ? reason.message : 'Staff activity could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [entityType, recordId, reloadKey])

  return (
    <section className="mt-5 rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-sm font-extrabold">Staff activity</h2>
      {loading ? (
        <p className="mt-4 text-sm text-[#777781]" role="status">
          Loading staff activity…
        </p>
      ) : error ? (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : (
        <div className="mt-4">
          <AdminAuditTimeline events={events} />
        </div>
      )}
    </section>
  )
}

/** Presents approved audit metadata without raw request or before/after payloads. */
export function AdminAuditTimeline({ events }: { events: AdminCatalogAuditEvent[] }) {
  if (!events.length) {
    return (
      <p className="rounded-xl border border-dashed border-[#d7d7dc] px-4 py-6 text-sm text-[#777781]">
        No staff actions have been recorded for this item.
      </p>
    )
  }

  return (
    <ol className="divide-y divide-[#ededf0]">
      {events.map((event) => (
        <li key={event.id} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-extrabold text-[#292930]">{event.action}</p>
            <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-800">
              {event.result}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#696973]">
            {event.target} · {event.actorLabel} · {event.permission ?? 'Permission not recorded'}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#85858e]">
            <time dateTime={event.occurredAt}>{formatAuditTime(event.occurredAt)}</time>
            {event.reasonCode && <span>Reason: {event.reasonCode}</span>}
            {event.requestId && <span>Request: {event.requestId}</span>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function formatAuditTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString()
}
