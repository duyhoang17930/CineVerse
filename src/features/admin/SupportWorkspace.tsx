import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import { createIdempotencyKey } from '../../api/public-api'
import {
  addAdminSupportCaseNote,
  listAdminSupportCases,
  readAdminSupportCase,
  updateAdminSupportCaseStatus,
  type SupportCaseDetail,
  type SupportCaseStatus,
  type SupportCaseSummary,
} from '../../api/admin'

const statuses: SupportCaseStatus[] = ['new', 'in_progress', 'resolved', 'spam']
const transitions: Record<SupportCaseStatus, SupportCaseStatus[]> = {
  new: ['in_progress', 'resolved', 'spam'],
  in_progress: ['resolved', 'spam'],
  resolved: ['in_progress'],
  spam: [],
}

export function SupportWorkspace({
  caseId,
  permissions,
}: {
  caseId?: string
  permissions: string[]
}) {
  if (caseId) {
    return (
      <SupportCaseDetailView
        caseId={caseId}
        canManage={permissions.includes('support.cases.manage')}
        canAddNotes={permissions.includes('support.cases.notes')}
      />
    )
  }
  return <SupportCaseQueue />
}

function SupportCaseQueue() {
  const [status, setStatus] = useState<SupportCaseStatus | ''>('')
  const [referenceInput, setReferenceInput] = useState('')
  const [reference, setReference] = useState('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [cases, setCases] = useState<SupportCaseSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminSupportCases({ status: status || undefined, cursor, reference: reference || undefined, limit: 20 })
      .then((result) => {
        if (!active) return
        setCases(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setCases([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Support cases could not be loaded. Try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [status, cursor, reference, reloadKey])

  function changeFilter(value: SupportCaseStatus | '') {
    setStatus(value)
    setCursor(undefined)
    setPreviousCursors([])
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCursor(undefined)
    setPreviousCursors([])
    setReference(referenceInput.trim())
  }

  return (
    <section aria-labelledby="support-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
            Customer care
          </p>
          <h1 id="support-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            Support cases
          </h1>
          <p className="mt-2 text-sm text-[#6d6d77]">
            Review consented requests and their audited handling history.
          </p>
        </div>
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Filter by status
          <select
            className="mt-1.5 block h-10 min-w-40 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={status}
            onChange={(event) => changeFilter(event.target.value as SupportCaseStatus | '')}
          >
            <option value="">All cases</option>
            {statuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold">
          Search by case reference
          <input
            className="mt-1.5 block h-10 w-72 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 font-mono text-xs outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            placeholder="Paste full case UUID"
            value={referenceInput}
            onChange={(event) => setReferenceInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">Search</button>
        {(reference || status) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => {
              setReferenceInput('')
              setReference('')
              changeFilter('')
            }}
          >
            Clear filters
          </button>
        )}
      </form>

      {error && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Case queue</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading cases…' : `${cases.length} cases on this page`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
            Loading support cases…
          </p>
        ) : cases.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3 font-black">Reference</th>
                  <th className="px-5 py-3 font-black">Submitted</th>
                  <th className="px-5 py-3 font-black">Status</th>
                  <th className="px-5 py-3 font-black">Consent</th>
                  <th className="px-5 py-3"><span className="sr-only">Open case</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {cases.map((record) => (
                  <tr key={record.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/support/${encodeURIComponent(record.id)}`}
                        className="font-mono text-xs font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]"
                      >
                        {record.id.slice(0, 8).toUpperCase()}
                      </a>
                      <p className="mt-1 text-xs text-[#777781]">{record.name}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{formatDate(record.createdAt)}</td>
                    <td className="px-5 py-4"><StatusBadge status={record.status} /></td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{record.consentVersion}</td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`/admin/support/${encodeURIComponent(record.id)}`}
                        className="text-xs font-extrabold text-[#c85d08] hover:underline"
                      >
                        Review
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No cases found</p>
            <p className="mt-1 text-xs text-[#777781]">Try another status filter or check back later.</p>
          </div>
        )}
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
              if (!nextCursor) return
              setPreviousCursors((items) => [...items, cursor])
              setCursor(nextCursor)
            }}
          >
            Next page
          </button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-[#777781]">
        Email and phone values are masked in this workspace. Case reads and changes are recorded by Support.
      </p>
    </section>
  )
}

function SupportCaseDetailView({
  caseId,
  canManage,
  canAddNotes,
}: {
  caseId: string
  canManage: boolean
  canAddNotes: boolean
}) {
  const [record, setRecord] = useState<SupportCaseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [noteIdempotencyKey, setNoteIdempotencyKey] = useState(createIdempotencyKey)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminSupportCase(caseId)
      .then((result) => {
        if (active) setRecord(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setRecord(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'This support case could not be loaded. Try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [caseId, reloadKey])

  async function refreshCase() {
    const result = await readAdminSupportCase(caseId)
    setRecord(result.data)
  }

  async function changeStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!record) return
    const form = new FormData(event.currentTarget)
    const nextStatus = String(form.get('status')) as SupportCaseStatus
    setPending(true)
    setError('')
    try {
      await updateAdminSupportCaseStatus(record.id, nextStatus)
      await refreshCase()
    } catch (reason) {
      setError(reason instanceof PublicApiError ? reason.message : 'The case status could not be changed.')
    } finally {
      setPending(false)
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!record) return
    setPending(true)
    setError('')
    try {
      await addAdminSupportCaseNote(record.id, note, noteIdempotencyKey)
      setNote('')
      setNoteIdempotencyKey(createIdempotencyKey())
      await refreshCase()
    } catch (reason) {
      setError(reason instanceof PublicApiError ? reason.message : 'The staff note could not be saved.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="support-case-heading">
      <a href="/admin/support" className="text-xs font-extrabold text-[#c85d08] hover:underline">
        ← Back to support cases
      </a>
      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">Loading case…</p>
      ) : !record ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center">
          <h1 id="support-case-heading" className="text-lg font-black">Case unavailable</h1>
          <p className="mt-2 text-sm text-[#777781]">The case may have expired or you may not have access.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">Support case</p>
              <h1 id="support-case-heading" className="mt-2 text-2xl font-black tracking-tight">
                {record.id.slice(0, 8).toUpperCase()}
              </h1>
              <p className="mt-2 text-sm text-[#6d6d77]">Submitted {formatDate(record.createdAt)}</p>
            </div>
            <StatusBadge status={record.status} />
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              <article className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Customer message</h2>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#4d4d57]">{record.message}</p>
              </article>
              <article className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Staff notes</h2>
                {record.notes.length ? (
                  <ol className="mt-4 space-y-4">
                    {record.notes.map((item, index) => (
                      <li key={`${item.createdAt}-${index}`} className="border-l-2 border-[#f3c39c] pl-4">
                        <p className="whitespace-pre-wrap text-sm leading-6 text-[#4d4d57]">{item.note}</p>
                        <p className="mt-1.5 text-[11px] text-[#85858e]">
                          {item.staffLabel} · {formatDate(item.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-[#777781]">No staff notes have been added.</p>
                )}
                {canAddNotes && (
                  <form className="mt-5 border-t border-[#ededf0] pt-5" onSubmit={addNote}>
                    <label className="block text-xs font-bold" htmlFor="support-note">Add a staff note</label>
                    <textarea
                      id="support-note"
                      name="note"
                      className="mt-2 min-h-28 w-full rounded-xl border border-[#d9d9de] p-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
                      maxLength={2000}
                      required
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value)
                        setNoteIdempotencyKey(createIdempotencyKey())
                      }}
                    />
                    <button className="admin-button admin-button-primary mt-3" disabled={pending || !note.trim()}>
                      {pending ? 'Saving…' : 'Add note'}
                    </button>
                  </form>
                )}
              </article>
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Case details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Name" value={record.name} />
                  <InfoRow label="Email" value={record.email} />
                  <InfoRow label="Phone" value={record.phone || 'Not provided'} />
                  <InfoRow label="Consent" value={record.consentVersion} />
                  <InfoRow label="Consented" value={formatDate(record.consentedAt)} />
                  <InfoRow label="Retention until" value={formatDate(record.retentionUntil)} />
                </dl>
              </section>

              {canManage && transitions[record.status].length > 0 && (
                <form className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm" onSubmit={changeStatus}>
                  <h2 className="text-sm font-extrabold">Update status</h2>
                  <label className="mt-4 block text-xs font-bold" htmlFor="support-case-status">
                    Move to
                  </label>
                  <select
                    id="support-case-status"
                    name="status"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
                    defaultValue={transitions[record.status][0]}
                  >
                    {transitions[record.status].map((item) => (
                      <option key={item} value={item}>{statusLabel(item)}</option>
                    ))}
                  </select>
                  <button className="admin-button admin-button-primary mt-4 w-full" disabled={pending}>
                    {pending ? 'Updating…' : 'Save status'}
                  </button>
                </form>
              )}

              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Activity</h2>
                {record.audit.length ? (
                  <ol className="mt-4 space-y-4">
                    {record.audit.map((event, index) => (
                      <li key={`${event.createdAt}-${index}`} className="border-l-2 border-[#e4e4e8] pl-3">
                        <p className="text-xs font-bold text-[#4d4d57]">{activityLabel(event.action)}</p>
                        {event.nextStatus && (
                          <p className="mt-1 text-[11px] text-[#777781]">
                            {event.previousStatus ? `${statusLabel(event.previousStatus)} → ` : ''}{statusLabel(event.nextStatus)}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-[#85858e]">{formatDate(event.createdAt)}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-[#777781]">No activity recorded.</p>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </section>
  )
}

function StatusBadge({ status }: { status: SupportCaseStatus }) {
  const tone: Record<SupportCaseStatus, string> = {
    new: 'bg-blue-50 text-blue-700',
    in_progress: 'bg-amber-50 text-amber-700',
    resolved: 'bg-emerald-50 text-emerald-700',
    spam: 'bg-[#f2f2f4] text-[#777781]',
  }
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${tone[status]}`}>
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

function statusLabel(status: SupportCaseStatus): string {
  return status.replace('_', ' ')
}

function activityLabel(action: string): string {
  const labels: Record<string, string> = {
    submitted: 'Case submitted',
    staff_viewed: 'Case reviewed',
    status_changed: 'Status changed',
    note_added: 'Staff note added',
    retention_purged: 'Case removed by retention policy',
  }
  return labels[action] || 'Case activity'
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
