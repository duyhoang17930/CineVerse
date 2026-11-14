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
import { SourceMediaManager } from './media/SourceMediaManager'
import { statusLabels } from './ui'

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
            : 'Không thể tải danh sách nội dung. Vui lòng thử lại.',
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
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
          Quản lý danh mục
        </p>
        <h1 id="editorial-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
          Nội dung biên tập
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6b7080]">
          Xem bài viết, chính sách, câu hỏi thường gặp và nội dung dịch vụ ở mọi trạng thái xuất bản.
          Nhân viên được cấp quyền có thể sửa bản nháp và thực hiện các thao tác vòng đời theo quyền.
        </p>
      </div>

      {canEdit && (
        <a className="admin-button admin-button-primary mt-5" href="/admin/catalog/content/new">
          Tạo bản nháp nội dung
        </a>
      )}

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Loại nội dung
          <select
            className="mt-1.5 block h-10 min-w-36 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as CatalogContentKind)
              resetPaging()
            }}
          >
            {kinds.map((item) => (
              <option key={item} value={item}>
                {kindLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Ngôn ngữ
          <select
            className="mt-1.5 block h-10 min-w-32 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value)
              resetPaging()
            }}
          >
            <option value="vi">Tiếng Việt (vi)</option>
            <option value="en">Tiếng Anh (en)</option>
          </select>
        </label>
        <label className="text-xs font-bold">
          Trạng thái xuất bản
          <select
            className="mt-1.5 block h-10 min-w-44 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CatalogMovieStatus | '')
              resetPaging()
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Tìm theo tiêu đề hoặc slug
          <input
            className="mt-1.5 block h-10 w-64 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Tìm kiếm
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
            Xóa bộ lọc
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
            Thử lại
          </button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Danh sách {kindLabel(kind).toLowerCase()}</p>
          <p className="text-xs text-[#6b7080]" aria-live="polite">
            {loading ? 'Đang tải…' : `${records.length} bản ghi trên trang này`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#6b7080]" role="status">
            Đang tải danh sách nội dung…
          </p>
        ) : records.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#6b7080]">
                <tr>
                  <th className="px-5 py-3 font-black">Tiêu đề và slug</th>
                  <th className="px-5 py-3 font-black">Phiên bản</th>
                  <th className="px-5 py-3 font-black">Chuyên mục</th>
                  <th className="px-5 py-3 font-black">Xuất bản</th>
                  <th className="px-5 py-3 font-black">Cập nhật</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">Xem bản ghi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {records.map((record) => (
                  <tr key={record.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/catalog/content/${encodeURIComponent(record.id)}`}
                        className="font-bold text-[#034ea2] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#034ea2]"
                      >
                        {record.title}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {record.slug} · {record.locale}
                      </p>
                      {record.summary && (
                        <p className="mt-2 max-w-xl text-xs leading-5 text-[#6b7080]">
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
                        className="text-xs font-extrabold text-[#034ea2] hover:underline"
                      >
                        Xem chi tiết
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">Không tìm thấy nội dung nào</p>
            <p className="mt-1 text-xs text-[#6b7080]">
              Hãy thử loại nội dung, ngôn ngữ hoặc bộ lọc trạng thái khác.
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
            Trang trước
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
            Trang sau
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
            : 'Không thể tải nội dung.',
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
          : 'Không thể tải phiên bản nội dung đã chọn.',
      )
    } finally {
      setComparisonLoading(false)
    }
  }

  return (
    <section aria-labelledby="editorial-detail-heading">
      <a
        href="/admin/catalog/content"
        className="text-xs font-extrabold text-[#034ea2] hover:underline"
      >
        ← Quay lại nội dung biên tập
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
            Thử lại
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#6b7080]" role="status">
          Đang tải nội dung…
        </p>
      ) : !content ? (
        <div className="mt-6 rounded-2xl border border-[#e3e7ef] bg-white p-8 text-center">
          <h1 id="editorial-detail-heading" className="text-lg font-black">
            Không có bản ghi
          </h1>
          <p className="mt-2 text-sm text-[#6b7080]">
            Bản ghi có thể đã bị xóa hoặc quyền truy cập của bạn đã thay đổi.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
                {kindLabel(content.kind)} · {content.locale}
              </p>
              <h1
                id="editorial-detail-heading"
                className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
              >
                {content.title}
              </h1>
              <p className="mt-2 font-mono text-xs text-[#6b7080]">
                {content.slug} · phiên bản {content.version}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {canEdit && ['draft', 'changes_requested'].includes(content.status) && (
                <a
                  className="admin-button admin-button-secondary"
                  href={`/admin/catalog/content/${encodeURIComponent(content.id)}/edit`}
                >
                  Sửa bản nháp
                </a>
              )}
              <StatusBadge status={content.status} />
            </div>
          </div>
          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-5">
              <SourceMediaManager owner="content" recordId={content.id} permissions={permissions} />
              <CatalogMediaManager
                entityType="content"
                recordId={content.id}
                status={content.status}
                updatedAt={content.updatedAt}
                artworks={content.artworks}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
              />
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Nội dung (Markdown)</h2>
                <pre className="mt-4 max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[#f8f8f9] p-4 font-mono text-xs leading-6 text-[#4d4d57]">
                  {content.bodyMarkdown || 'Chưa có nội dung.'}
                </pre>
              </section>
            </div>
            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Thông tin xuất bản</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Loại" value={kindLabel(content.kind)} />
                  <InfoRow label="Chuyên mục" value={content.category || 'Chưa đặt'} />
                  <InfoRow
                    label="Hiệu lực từ"
                    value={content.effectiveAt ? formatDate(content.effectiveAt) : 'Chưa đặt'}
                  />
                  <InfoRow
                    label="Hiệu lực đến"
                    value={content.validUntil ? formatDate(content.validUntil) : 'Không có ngày kết thúc'}
                  />
                  <InfoRow
                    label="Xuất bản"
                    value={content.publishedAt ? formatDate(content.publishedAt) : 'Chưa xuất bản'}
                  />
                  <InfoRow label="Ngày tạo" value={formatDate(content.createdAt)} />
                  <InfoRow label="Cập nhật" value={formatDate(content.updatedAt)} />
                </dl>
              </section>
              <CatalogVersionHistory
                entityType="content"
                currentId={content.id}
                versions={content.versionHistory}
                onCompare={(id) => void compareVersion(id)}
              />
              {comparisonLoading && (
                <p className="text-xs text-[#6b7080]" role="status">
                  Đang tải so sánh phiên bản…
                </p>
              )}
              {comparisonError && (
                <p className="text-xs text-red-700" role="alert">
                  {comparisonError}
                </p>
              )}
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Nguồn dữ liệu</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Chủ sở hữu" value={content.sourceOwner || 'Chưa ghi nhận'} />
                  <InfoRow label="Tham chiếu" value={content.sourceReference || 'Chưa ghi nhận'} />
                </dl>
              </section>
              <CatalogWorkflowActions
                recordId={content.id}
                recordType="content"
                status={content.status}
                updatedAt={content.updatedAt}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
                version={content.version}
                publishedAt={content.publishedAt}
                versionHistory={content.versionHistory}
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
    { label: 'Loại', previous: kindLabel(previous.kind), current: kindLabel(current.kind) },
    { label: 'Slug', previous: previous.slug, current: current.slug },
    { label: 'Tiêu đề', previous: previous.title, current: current.title },
    { label: 'Tóm tắt', previous: text(previous.summary), current: text(current.summary) },
    { label: 'Nội dung', previous: previous.bodyMarkdown, current: current.bodyMarkdown },
    { label: 'Chuyên mục', previous: text(previous.category), current: text(current.category) },
    {
      label: 'Chủ sở hữu nguồn',
      previous: text(previous.sourceOwner),
      current: text(current.sourceOwner),
    },
    {
      label: 'Tham chiếu nguồn',
      previous: text(previous.sourceReference),
      current: text(current.sourceReference),
    },
    {
      label: 'Ngày hiệu lực',
      previous: text(previous.effectiveAt),
      current: text(current.effectiveAt),
    },
    {
      label: 'Hiệu lực đến',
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
            : 'Không thể tải bản nháp nội dung.',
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
        setNotice('Đã lưu thay đổi bản nháp.')
      } else {
        const result = await createAdminCatalogContentDraft(input)
        window.location.href = `/admin/catalog/content/${encodeURIComponent(result.data.id)}`
      }
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason
          : 'Không thể lưu bản nháp nội dung. Hãy kiểm tra các trường và thử lại.',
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
        Quyền nhân viên của bạn không cho phép chỉnh sửa bản nháp danh mục.
      </p>
    )
  }
  if (loading)
    return (
      <p className="py-16 text-center text-sm text-[#6b7080]" role="status">
        Đang tải bản nháp nội dung…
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
      <div className="rounded-2xl border border-[#e3e7ef] bg-white p-6">
        <p className="text-sm font-bold">Nội dung này không phải là bản nháp có thể chỉnh sửa.</p>
        <a
          className="mt-4 inline-flex text-xs font-extrabold text-[#034ea2] hover:underline"
          href={`/admin/catalog/content/${encodeURIComponent(contentId)}`}
        >
          Quay lại nội dung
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
        className="text-xs font-extrabold text-[#034ea2] hover:underline"
      >
        ← Quay lại nội dung biên tập
      </a>
      <div className="mt-5 rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-7">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
          Quản lý danh mục
        </p>
        <h1 id="editorial-draft-heading" className="mt-2 text-2xl font-black tracking-tight">
          {contentId ? 'Sửa bản nháp nội dung' : 'Tạo bản nháp nội dung'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6b7080]">
          Khi lưu, bản ghi vẫn ở trạng thái nháp. Việc duyệt, xuất bản và ngừng phát hành dùng các quyền
          nhân viên riêng biệt.
        </p>

        <div className="mt-6">
          <AdminMutationForm
            onSubmit={save}
            isDirty={dirty}
            isPending={pending}
            saveLabel={contentId ? 'Lưu bản nháp' : 'Tạo bản nháp'}
            error={error}
            notice={notice}
            cancelHref={
              contentId
                ? `/admin/catalog/content/${encodeURIComponent(contentId)}`
                : '/admin/catalog/content'
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <ContentField label="Loại nội dung">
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
              <ContentField label="Ngôn ngữ">
                <select
                  className={contentInputClass}
                  value={value.locale}
                  onChange={(event) => updateField('locale', event.target.value)}
                >
                  <option value="vi">Tiếng Việt (vi)</option>
                  <option value="en">Tiếng Anh (en)</option>
                </select>
              </ContentField>
              <ContentField label="Tiêu đề">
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
              <ContentField label="Chuyên mục">
                <input
                  className={contentInputClass}
                  maxLength={120}
                  value={value.category}
                  onChange={(event) => updateField('category', event.target.value)}
                />
              </ContentField>
              {value.kind === 'policy' && (
                <ContentField label="Hiệu lực từ">
                  <input
                    className={contentInputClass}
                    type="datetime-local"
                    value={value.effectiveAt}
                    onChange={(event) => updateField('effectiveAt', event.target.value)}
                  />
                </ContentField>
              )}
              <ContentField label="Hiệu lực đến">
                <input
                  className={contentInputClass}
                  type="datetime-local"
                  value={value.validUntil}
                  onChange={(event) => updateField('validUntil', event.target.value)}
                />
              </ContentField>
              <ContentField label="Chủ sở hữu nguồn">
                <input
                  className={contentInputClass}
                  maxLength={160}
                  value={value.sourceOwner}
                  onChange={(event) => updateField('sourceOwner', event.target.value)}
                />
              </ContentField>
              <ContentField label="Tham chiếu nguồn">
                <input
                  className={contentInputClass}
                  maxLength={1000}
                  value={value.sourceReference}
                  onChange={(event) => updateField('sourceReference', event.target.value)}
                />
              </ContentField>
            </div>
            <ContentField label="Tóm tắt">
              <textarea
                className={`${contentInputClass} min-h-24 py-3`}
                maxLength={2000}
                value={value.summary}
                onChange={(event) => updateField('summary', event.target.value)}
              />
            </ContentField>
            <ContentField label="Nội dung (Markdown)">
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
  'mt-1.5 block h-11 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15'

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

const kindLabels: Record<CatalogContentKind, string> = {
  article: 'Bài viết',
  policy: 'Chính sách',
  faq: 'Câu hỏi thường gặp',
  service: 'Dịch vụ',
}

function kindLabel(kind: CatalogContentKind): string {
  return kindLabels[kind] ?? kind[0]!.toUpperCase() + kind.slice(1)
}

function statusLabel(status: string): string {
  return statusLabels[status] ?? status.replaceAll('_', ' ')
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
