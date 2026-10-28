export interface AdminAuditEvent {
  id: string
  action: string
  target: string
  actorLabel: string
  permission: string
  result: 'accepted' | 'rejected'
  reasonCode: string | null
  requestId: string
  occurredAt: string
}

/** Presents only approved audit metadata; raw request and before/after payloads are excluded. */
export function AdminAuditTimeline({ events }: { events: AdminAuditEvent[] }) {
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
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                event.result === 'accepted'
                  ? 'bg-green-50 text-green-800'
                  : 'bg-red-50 text-red-800'
              }`}
            >
              {event.result}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#696973]">
            {event.target} · {event.actorLabel} · {event.permission}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#85858e]">
            <time dateTime={event.occurredAt}>{formatAuditTime(event.occurredAt)}</time>
            {event.reasonCode && <span>Reason: {event.reasonCode}</span>}
            <span>Request: {event.requestId}</span>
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
