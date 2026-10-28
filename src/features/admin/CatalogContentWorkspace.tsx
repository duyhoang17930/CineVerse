import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { PublicApiError } from '../../api/client'
import {
  createAdminCatalogContentDraft,
  listAdminCatalogContent,
  readAdminCatalogContent,
  updateAdminCatalogContentDraft,
  type AdminCatalogContentDetail,
  type AdminCatalogContentSummary,
  type CatalogContentKind,
  type CatalogMovieStatus,
} from '../../api/admin'
import type { AdminCatalogContentDraftInput } from '@cineverse/contracts'
import { AdminMutationForm } from './AdminMutationForm'
import { CatalogAuditHistory } from './AdminAuditTimeline'
import { CatalogWorkflowActions } from './CatalogWorkflowActions'
import {
  CatalogVersionDiff,
  CatalogVersionHistory,
  type CatalogVersionDiffField,
} from './CatalogVersionHistory'
import type { AdminPermission } from '../../api/admin'
import { CatalogMediaManager } from './CatalogMediaManager'

const kinds: CatalogContentKind[] = ['article', 'policy', 'faq', 'service']
const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CatalogContentWorkspace({
  contentId,
  create = false,
  edit = false,
  canEdit = false,
  permissions = [],
}: {
  contentId?: string
  create?: boolean
  edit?: boolean
  canEdit?: boolean
  permissions?: AdminPermission[]
}) {
  if (create || edit) {
    return <CatalogContentDraftForm contentId={edit ? contentId : undefined} canEdit={canEdit} />
  }
  return contentId ? (
    <ContentDetailView contentId={contentId} permissions={permissions} />
  ) : (
    <ContentQueue canEdit={canEdit} />
  )
}

function ContentQueue({ canEdit }: { canEdit: boolean }) {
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
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          Catalog operations
        </p>
        <h1 id="editorial-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
          Editorial content
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
          Inspect articles, policies, FAQs, and service copy across publication states. Authorized
          staff can edit drafts and use permission-gated lifecycle actions.
        </p>
      </div>

      {canEdit && (
        <a className="admin-button admin-button-primary mt-5" href="/admin/catalog/content/new">
          Create editorial draft
        </a>
      )}

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Content type
          <select
            className="mt-1.5 block h-10 min-w-36 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as CatalogContentKind)
              resetPaging()
            }}
          >
            {kinds.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Locale
          <select
            className="mt-1.5 block h-10 min-w-32 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value)
              resetPaging()
            }}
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
          Search title or slug
          <input
            className="mt-1.5 block h-10 w-64 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Search
        </button>
        {(query || status) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => {
              setQuery('')
              setQueryInput('')
              setStatus('')
              resetPaging()
            }}
          >
            Clear filters
          </button>
        )}
      </form>

      {error && (
        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="font-extrabold underline"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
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
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
            Loading editorial records…
          </p>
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
                  <th className="px-5 py-3">
                    <span className="sr-only">Inspect record</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/catalog/content/${encodeURIComponent(record.id)}`}
                        className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]"
                      >
                        {record.title}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {record.slug} · {record.locale}
                      </p>
                      {record.summary && (
                        <p className="mt-2 max-w-xl text-xs leading-5 text-[#777781]">
                          {record.summary}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">v{record.version}</td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{record.category || '—'}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={record.status} />
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">
                      {formatDate(record.updatedAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`/admin/catalog/content/${encodeURIComponent(record.id)}`}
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
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No editorial records found</p>
            <p className="mt-1 text-xs text-[#777781]">
              Try a different content type, locale, or publication filter.
            </p>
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
              if (nextCursor) {
                setPreviousCursors((items) => [...items, cursor])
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

function ContentDetailView({
  contentId,
  permissions,
}: {
  contentId: string
  permissions: AdminPermission[]
}) {
  const canEdit = permissions.includes('catalog.content.edit')
  const [content, setContent] = useState<AdminCatalogContentDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [comparison, setComparison] = useState<AdminCatalogContentDetail | null>(null)
  const [comparisonError, setComparisonError] = useState('')
  const [comparisonLoading, setComparisonLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminCatalogContent(contentId)
      .then((result) => {
        if (active) setContent(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setContent(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'The editorial record could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [contentId, reloadKey])

  async function compareVersion(id: string) {
    setComparisonLoading(true)
    setComparisonError('')
    try {
      const result = await readAdminCatalogContent(id)
      setComparison(result.data)
    } catch (reason) {
      setComparisonError(
        reason instanceof PublicApiError
          ? reason.message
          : 'The selected editorial version could not be loaded.',
      )
    } finally {
      setComparisonLoading(false)
    }
  }

  return (
    <section aria-labelledby="editorial-detail-heading">
      <a
        href="/admin/catalog/content"
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to editorial content
      </a>
      {error && (
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="font-extrabold underline"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">
          Loading editorial record…
        </p>
      ) : !content ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center">
          <h1 id="editorial-detail-heading" className="text-lg font-black">
            Record unavailable
          </h1>
          <p className="mt-2 text-sm text-[#777781]">
            The record may have been removed or your access may have changed.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
                {kindLabel(content.kind)} · {content.locale}
              </p>
              <h1
                id="editorial-detail-heading"
                className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
              >
                {content.title}
              </h1>
              <p className="mt-2 font-mono text-xs text-[#777781]">
                {content.slug} · version {content.version}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {canEdit && ['draft', 'changes_requested'].includes(content.status) && (
                <a
                  className="admin-button admin-button-secondary"
                  href={`/admin/catalog/content/${encodeURIComponent(content.id)}/edit`}
                >
                  Edit draft
                </a>
              )}
              <StatusBadge status={content.status} />
            </div>
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              <CatalogMediaManager
                entityType="content"
                recordId={content.id}
                status={content.status}
                updatedAt={content.updatedAt}
                artworks={content.artworks}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
              />
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Markdown body</h2>
                <pre className="mt-4 max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[#f8f8f9] p-4 font-mono text-xs leading-6 text-[#4d4d57]">
                  {content.bodyMarkdown || 'No body has been provided.'}
                </pre>
              </section>
            </div>
            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Publication details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Kind" value={content.kind} />
                  <InfoRow label="Category" value={content.category || 'Not set'} />
                  <InfoRow
                    label="Effective"
                    value={content.effectiveAt ? formatDate(content.effectiveAt) : 'Not set'}
                  />
                  <InfoRow
                    label="Valid until"
                    value={content.validUntil ? formatDate(content.validUntil) : 'No end date'}
                  />
                  <InfoRow
                    label="Published"
                    value={content.publishedAt ? formatDate(content.publishedAt) : 'Not published'}
                  />
                  <InfoRow label="Created" value={formatDate(content.createdAt)} />
                  <InfoRow label="Updated" value={formatDate(content.updatedAt)} />
                </dl>
              </section>
              <CatalogVersionHistory
                entityType="content"
                currentId={content.id}
                versions={content.versionHistory}
                onCompare={(id) => void compareVersion(id)}
              />
              {comparisonLoading && (
                <p className="text-xs text-[#777781]" role="status">
                  Loading version comparison…
                </p>
              )}
              {comparisonError && (
                <p className="text-xs text-red-700" role="alert">
                  {comparisonError}
                </p>
              )}
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Source attribution</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Owner" value={content.sourceOwner || 'Not recorded'} />
                  <InfoRow label="Reference" value={content.sourceReference || 'Not recorded'} />
                </dl>
              </section>
              <CatalogWorkflowActions
                recordId={content.id}
                recordType="content"
                status={content.status}
                updatedAt={content.updatedAt}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
              />
            </aside>
          </div>
          {comparison && (
            <CatalogVersionDiff
              currentVersion={content.version}
              previousVersion={comparison.version}
              fields={contentVersionDiff(comparison, content)}
              onClose={() => setComparison(null)}
            />
          )}
          <CatalogAuditHistory entityType="content" recordId={content.id} reloadKey={reloadKey} />
        </>
      )}
    </section>
  )
}

function contentVersionDiff(
  previous: AdminCatalogContentDetail,
  current: AdminCatalogContentDetail,
): CatalogVersionDiffField[] {
  const text = (value: unknown) =>
    typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value, null, 2)
  return [
    { label: 'Kind', previous: previous.kind, current: current.kind },
    { label: 'Slug', previous: previous.slug, current: current.slug },
    { label: 'Title', previous: previous.title, current: current.title },
    { label: 'Summary', previous: text(previous.summary), current: text(current.summary) },
    { label: 'Body', previous: previous.bodyMarkdown, current: current.bodyMarkdown },
    { label: 'Category', previous: text(previous.category), current: text(current.category) },
    {
      label: 'Source owner',
      previous: text(previous.sourceOwner),
      current: text(current.sourceOwner),
    },
    {
      label: 'Source reference',
      previous: text(previous.sourceReference),
      current: text(current.sourceReference),
    },
    {
      label: 'Effective date',
      previous: text(previous.effectiveAt),
      current: text(current.effectiveAt),
    },
    {
      label: 'Valid until',
      previous: text(previous.validUntil),
      current: text(current.validUntil),
    },
  ]
}

interface ContentDraftFormValue {
  kind: CatalogContentKind
  slug: string
  locale: string
  title: string
  summary: string
  bodyMarkdown: string
  category: string
  sourceOwner: string
  sourceReference: string
  effectiveAt: string
  validUntil: string
}

const emptyContentDraft: ContentDraftFormValue = {
  kind: 'article',
  slug: '',
  locale: 'vi',
  title: '',
  summary: '',
  bodyMarkdown: '',
  category: '',
  sourceOwner: '',
  sourceReference: '',
  effectiveAt: '',
  validUntil: '',
}

function CatalogContentDraftForm({ contentId, canEdit }: { contentId?: string; canEdit: boolean }) {
  const [content, setContent] = useState<AdminCatalogContentDetail | null>(null)
  const [value, setValue] = useState<ContentDraftFormValue>(emptyContentDraft)
  const [loading, setLoading] = useState(Boolean(contentId))
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState<PublicApiError | string | null>(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!contentId) return
    let active = true
    setLoading(true)
    setLoadError('')
    void readAdminCatalogContent(contentId)
      .then(({ data }) => {
        if (!active) return
        setContent(data)
        setValue({
          kind: data.kind,
          slug: data.slug,
          locale: data.locale,
          title: data.title,
          summary: data.summary ?? '',
          bodyMarkdown: data.bodyMarkdown,
          category: data.category ?? '',
          sourceOwner: data.sourceOwner ?? '',
          sourceReference: data.sourceReference ?? '',
          effectiveAt: toLocalDateTime(data.effectiveAt),
          validUntil: toLocalDateTime(data.validUntil),
        })
      })
      .catch((reason: unknown) => {
        if (!active) return
        setLoadError(
          reason instanceof PublicApiError
            ? reason.message
            : 'The editorial draft could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [contentId])

  function updateField<K extends keyof ContentDraftFormValue>(
    key: K,
    next: ContentDraftFormValue[K],
  ) {
    setValue((current) => ({ ...current, [key]: next }))
    setDirty(true)
    setError(null)
    setNotice('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setNotice('')
    try {
      const input: AdminCatalogContentDraftInput = {
        kind: value.kind,
        slug: value.slug.trim().toLowerCase(),
        locale: value.locale,
        title: value.title.trim(),
        summary: value.summary.trim() || null,
        bodyMarkdown: value.bodyMarkdown,
        category: value.category.trim() || null,
        sourceOwner: value.sourceOwner.trim() || null,
        sourceReference: value.sourceReference.trim() || null,
        effectiveAt:
          value.kind === 'policy' && value.effectiveAt
            ? new Date(value.effectiveAt).toISOString()
            : null,
        validUntil: value.validUntil ? new Date(value.validUntil).toISOString() : null,
      }
      if (contentId && content) {
        const result = await updateAdminCatalogContentDraft(contentId, {
          ...input,
          expectedUpdatedAt: content.updatedAt,
        })
        setContent(result.data)
        setDirty(false)
        setNotice('Draft changes saved.')
      } else {
        const result = await createAdminCatalogContentDraft(input)
        window.location.href = `/admin/catalog/content/${encodeURIComponent(result.data.id)}`
      }
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason
          : 'The editorial draft could not be saved. Check the fields and try again.',
      )
    } finally {
      setPending(false)
    }
  }

  if (!canEdit) {
    return (
      <p
        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        role="alert"
      >
        Your staff permissions do not allow Catalog draft changes.
      </p>
    )
  }
  if (loading)
    return (
      <p className="py-16 text-center text-sm text-[#777781]" role="status">
        Loading editorial draft…
      </p>
    )
  if (loadError)
    return (
      <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
        {loadError}
      </p>
    )
  if (contentId && (!content || !['draft', 'changes_requested'].includes(content.status))) {
    return (
      <div className="rounded-2xl border border-[#e4e4e8] bg-white p-6">
        <p className="text-sm font-bold">This editorial record is not an editable draft.</p>
        <a
          className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
          href={`/admin/catalog/content/${encodeURIComponent(contentId)}`}
        >
          Return to editorial record
        </a>
      </div>
    )
  }

  return (
    <section aria-labelledby="editorial-draft-heading">
      <a
        href={
          contentId
            ? `/admin/catalog/content/${encodeURIComponent(contentId)}`
            : '/admin/catalog/content'
        }
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to editorial content
      </a>
      <div className="mt-5 rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-7">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          Catalog operations
        </p>
        <h1 id="editorial-draft-heading" className="mt-2 text-2xl font-black tracking-tight">
          {contentId ? 'Edit editorial draft' : 'Create editorial draft'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6d6d77]">
          Saving keeps this record in draft. Review, publication, and retirement use separate staff
          permissions.
        </p>

        <div className="mt-6">
          <AdminMutationForm
            onSubmit={save}
            isDirty={dirty}
            isPending={pending}
            saveLabel={contentId ? 'Save draft' : 'Create draft'}
            error={error}
            notice={notice}
            cancelHref={
              contentId
                ? `/admin/catalog/content/${encodeURIComponent(contentId)}`
                : '/admin/catalog/content'
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <ContentField label="Content type">
                <select
                  className={contentInputClass}
                  value={value.kind}
                  onChange={(event) => {
                    const kind = event.target.value as CatalogContentKind
                    setValue((current) => ({
                      ...current,
                      kind,
                      effectiveAt: kind === 'policy' ? current.effectiveAt : '',
                    }))
                    setDirty(true)
                    setError(null)
                    setNotice('')
                  }}
                >
                  {kinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {kindLabel(kind)}
                    </option>
                  ))}
                </select>
              </ContentField>
              <ContentField label="Locale">
                <select
                  className={contentInputClass}
                  value={value.locale}
                  onChange={(event) => updateField('locale', event.target.value)}
                >
                  <option value="vi">Vietnamese (vi)</option>
                  <option value="en">English (en)</option>
                </select>
              </ContentField>
              <ContentField label="Title">
                <input
                  className={contentInputClass}
                  maxLength={240}
                  required
                  value={value.title}
                  onChange={(event) => updateField('title', event.target.value)}
                />
              </ContentField>
              <ContentField label="Slug">
                <input
                  className={contentInputClass}
                  maxLength={120}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                  value={value.slug}
                  onChange={(event) => updateField('slug', event.target.value)}
                />
              </ContentField>
              <ContentField label="Category">
                <input
                  className={contentInputClass}
                  maxLength={120}
                  value={value.category}
                  onChange={(event) => updateField('category', event.target.value)}
                />
              </ContentField>
              {value.kind === 'policy' && (
                <ContentField label="Effective at">
                  <input
                    className={contentInputClass}
                    type="datetime-local"
                    value={value.effectiveAt}
                    onChange={(event) => updateField('effectiveAt', event.target.value)}
                  />
                </ContentField>
              )}
              <ContentField label="Valid until">
                <input
                  className={contentInputClass}
                  type="datetime-local"
                  value={value.validUntil}
                  onChange={(event) => updateField('validUntil', event.target.value)}
                />
              </ContentField>
              <ContentField label="Source owner">
                <input
                  className={contentInputClass}
                  maxLength={160}
                  value={value.sourceOwner}
                  onChange={(event) => updateField('sourceOwner', event.target.value)}
                />
              </ContentField>
              <ContentField label="Source reference">
                <input
                  className={contentInputClass}
                  maxLength={1000}
                  value={value.sourceReference}
                  onChange={(event) => updateField('sourceReference', event.target.value)}
                />
              </ContentField>
            </div>
            <ContentField label="Summary">
              <textarea
                className={`${contentInputClass} min-h-24 py-3`}
                maxLength={2000}
                value={value.summary}
                onChange={(event) => updateField('summary', event.target.value)}
              />
            </ContentField>
            <ContentField label="Body (Markdown)">
              <textarea
                className={`${contentInputClass} min-h-72 py-3 font-mono text-xs leading-6`}
                maxLength={100000}
                value={value.bodyMarkdown}
                onChange={(event) => updateField('bodyMarkdown', event.target.value)}
              />
            </ContentField>
          </AdminMutationForm>
        </div>
      </div>
    </section>
  )
}

const contentInputClass =
  'mt-1.5 block h-11 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15'

function ContentField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-bold">
      {label}
      {children}
    </label>
  )
}

function toLocalDateTime(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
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
