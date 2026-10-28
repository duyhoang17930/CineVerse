import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminCatalogContent,
  readAdminCatalogContent,
  type AdminCatalogContentDetail,
  type AdminCatalogContentSummary,
  type CatalogContentKind,
  type CatalogMovieStatus,
} from '../../api/admin'

const kinds: CatalogContentKind[] = ['article', 'policy', 'faq', 'service']
const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CatalogContentWorkspace({ contentId }: { contentId?: string }) {
  return contentId ? <ContentDetailView contentId={contentId} /> : <ContentQueue />
}

function ContentQueue() {
  const [kind, setKind] = useState<CatalogContentKind>('article')
  const [locale, setLocale] = useState('vi')
  const [status, setStatus] = useState<CatalogMovieStatus | ''>('')
  const [queryInput, setQueryInput] = useState('')
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [records, setRecords] = useState<AdminCatalogContentSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminCatalogContent({
      kind,
      locale,
      limit: 20,
      ...(status ? { status } : {}),
      ...(query ? { q: query } : {}),
      ...(cursor ? { cursor } : {}),
    })
      .then((result) => {
        if (!active) return
        setRecords(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setRecords([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Editorial records could not be loaded. Try again.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [kind, locale, status, query, cursor, reloadKey])

  function resetPaging() {
    setCursor(undefined)
    setPreviousCursors([])
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(queryInput.trim())
    resetPaging()
  }

  return (
    <section aria-labelledby="editorial-heading">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">Catalog operations</p>
        <h1 id="editorial-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Editorial content</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
          Inspect articles, policies, FAQs, and service copy across publication states. Content remains read-only in this console.
        </p>
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Content type
          <select
            className="mt-1.5 block h-10 min-w-36 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={kind}
            onChange={(event) => { setKind(event.target.value as CatalogContentKind); resetPaging() }}
          >
            {kinds.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold">
          Locale
          <select
            className="mt-1.5 block h-10 min-w-32 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={locale}
            onChange={(event) => { setLocale(event.target.value); resetPaging() }}
          >
            <option value="vi">Vietnamese (vi)</option>
            <option value="en">English (en)</option>
          </select>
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
        <label className="text-xs font-bold">
          Search title or slug
          <input
            className="mt-1.5 block h-10 w-64 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">Search</button>
        {(query || status) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => { setQuery(''); setQueryInput(''); setStatus(''); resetPaging() }}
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
          <p className="text-sm font-extrabold">{kindLabel(kind)} records</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading records…' : `${records.length} records on this page`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">Loading editorial records…</p>
        ) : records.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3 font-black">Title and slug</th>
                  <th className="px-5 py-3 font-black">Version</th>
                  <th className="px-5 py-3 font-black">Category</th>
                  <th className="px-5 py-3 font-black">Publication</th>
                  <th className="px-5 py-3 font-black">Updated</th>
                  <th className="px-5 py-3"><span className="sr-only">Inspect record</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a href={`/admin/catalog/content/${encodeURIComponent(record.id)}`} className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]">
                        {record.title}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">{record.slug} · {record.locale}</p>
                      {record.summary && <p className="mt-2 max-w-xl text-xs leading-5 text-[#777781]">{record.summary}</p>}
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">v{record.version}</td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{record.category || '—'}</td>
                    <td className="px-5 py-4"><StatusBadge status={record.status} /></td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{formatDate(record.updatedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <a href={`/admin/catalog/content/${encodeURIComponent(record.id)}`} className="text-xs font-extrabold text-[#c85d08] hover:underline">Inspect</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No editorial records found</p>
            <p className="mt-1 text-xs text-[#777781]">Try a different content type, locale, or publication filter.</p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#ededf0] px-5 py-3">
          <button
            className="admin-button admin-button-secondary"
            disabled={loading || previousCursors.length === 0}
            onClick={() => { const previous = [...previousCursors]; setCursor(previous.pop()); setPreviousCursors(previous) }}
          >Previous</button>
          <button
            className="admin-button admin-button-secondary"
            disabled={loading || !nextCursor}
            onClick={() => { if (nextCursor) { setPreviousCursors((items) => [...items, cursor]); setCursor(nextCursor) } }}
          >Next page</button>
        </div>
      </div>
    </section>
  )
}

function ContentDetailView({ contentId }: { contentId: string }) {
  const [content, setContent] = useState<AdminCatalogContentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminCatalogContent(contentId)
      .then((result) => { if (active) setContent(result.data) })
      .catch((reason: unknown) => {
        if (!active) return
        setContent(null)
        setError(reason instanceof PublicApiError ? reason.message : 'The editorial record could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [contentId, reloadKey])

  return (
    <section aria-labelledby="editorial-detail-heading">
      <a href="/admin/catalog/content" className="text-xs font-extrabold text-[#c85d08] hover:underline">← Back to editorial content</a>
      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">Loading editorial record…</p>
      ) : !content ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center">
          <h1 id="editorial-detail-heading" className="text-lg font-black">Record unavailable</h1>
          <p className="mt-2 text-sm text-[#777781]">The record may have been removed or your access may have changed.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">{kindLabel(content.kind)} · {content.locale}</p>
              <h1 id="editorial-detail-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{content.title}</h1>
              <p className="mt-2 font-mono text-xs text-[#777781]">{content.slug} · version {content.version}</p>
            </div>
            <StatusBadge status={content.status} />
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-sm font-extrabold">Markdown body</h2>
              <pre className="mt-4 max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[#f8f8f9] p-4 font-mono text-xs leading-6 text-[#4d4d57]">{content.bodyMarkdown || 'No body has been provided.'}</pre>
            </section>
            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Publication details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Kind" value={content.kind} />
                  <InfoRow label="Category" value={content.category || 'Not set'} />
                  <InfoRow label="Effective" value={content.effectiveAt ? formatDate(content.effectiveAt) : 'Not set'} />
                  <InfoRow label="Valid until" value={content.validUntil ? formatDate(content.validUntil) : 'No end date'} />
                  <InfoRow label="Published" value={content.publishedAt ? formatDate(content.publishedAt) : 'Not published'} />
                  <InfoRow label="Created" value={formatDate(content.createdAt)} />
                  <InfoRow label="Updated" value={formatDate(content.updatedAt)} />
                </dl>
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Source attribution</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Owner" value={content.sourceOwner || 'Not recorded'} />
                  <InfoRow label="Reference" value={content.sourceReference || 'Not recorded'} />
                </dl>
              </section>
              <section className="rounded-2xl border border-[#ead9c8] bg-[#fffaf5] p-5">
                <h2 className="text-xs font-extrabold">Owner workflow required</h2>
                <p className="mt-2 text-xs leading-5 text-[#6d6d77]">Draft changes, review, and publication remain with the Catalog owner workflow.</p>
              </section>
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
  return (
    <div className="flex flex-col gap-1 border-b border-[#f0f0f2] pb-3 last:border-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-3">
      <dt className="text-[#85858e]">{label}</dt>
      <dd className="break-all text-left font-semibold text-[#4d4d57] sm:text-right">{value}</dd>
    </div>
  )
}

function kindLabel(kind: CatalogContentKind): string {
  return kind[0]!.toUpperCase() + kind.slice(1)
}

function statusLabel(status: string): string {
  return status.replaceAll('_', ' ')
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
