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
  const [referenceError, setReferenceError] = useState('')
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
            : 'Không thể tải danh sách yêu cầu hỗ trợ. Vui lòng thử lại.',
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
    const value = referenceInput.trim()
    if (
      value &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ) {
      setReferenceError(
        'Vui lòng nhập đầy đủ mã UUID của yêu cầu, ví dụ: 123e4567-e89b-42d3-a456-426614174000.',
      )
      return
    }
    setReferenceError('')
    setCursor(undefined)
    setPreviousCursors([])
    setReference(value)
  }

  return (
    <section aria-labelledby="support-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
            Chăm sóc khách hàng
          </p>
          <h1 id="support-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            Yêu cầu hỗ trợ
          </h1>
          <p className="mt-2 text-sm text-[#6b7080]">
            Xem các yêu cầu đã được khách hàng đồng ý và lịch sử xử lý đã ghi nhận.
          </p>
        </div>
      </div>

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Lọc theo trạng thái
          <select
            className="mt-1.5 block h-10 min-w-40 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={status}
            onChange={(event) => changeFilter(event.target.value as SupportCaseStatus | '')}
          >
            <option value="">Tất cả yêu cầu</option>
            {statuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold">
          Tìm theo mã yêu cầu
          <input
            className="mt-1.5 block h-10 w-72 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 font-mono text-xs outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            placeholder="Dán đầy đủ UUID của yêu cầu"
            aria-invalid={Boolean(referenceError)}
            aria-describedby={referenceError ? 'support-reference-error' : undefined}
            value={referenceInput}
            onChange={(event) => {
              setReferenceInput(event.target.value)
              setReferenceError('')
            }}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">Tìm kiếm</button>
        {(reference || status) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => {
              setReferenceInput('')
              setReferenceError('')
              setReference('')
              changeFilter('')
            }}
          >
            Xóa bộ lọc
          </button>
        )}
      </form>
      {referenceError && (
        <p id="support-reference-error" className="mt-2 text-sm text-red-700" role="alert">
          {referenceError}
        </p>
      )}

      {error && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>
            Thử lại
          </button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Danh sách yêu cầu</p>
          <p className="text-xs text-[#6b7080]" aria-live="polite">
            {loading ? 'Đang tải…' : `${cases.length} yêu cầu trên trang này`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#6b7080]" role="status">
            Đang tải yêu cầu hỗ trợ…
          </p>
        ) : cases.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#6b7080]">
                <tr>
                  <th className="px-5 py-3 font-black">Mã yêu cầu</th>
                  <th className="px-5 py-3 font-black">Ngày gửi</th>
                  <th className="px-5 py-3 font-black">Trạng thái</th>
                  <th className="px-5 py-3 font-black">Đồng ý</th>
                  <th className="px-5 py-3"><span className="sr-only">Mở yêu cầu</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {cases.map((record) => (
                  <tr key={record.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/support/${encodeURIComponent(record.id)}`}
                        className="font-mono text-xs font-bold text-[#034ea2] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#034ea2]"
                      >
                        {record.id.slice(0, 8).toUpperCase()}
                      </a>
                      <p className="mt-1 text-xs text-[#6b7080]">{record.name}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{formatDate(record.createdAt)}</td>
                    <td className="px-5 py-4"><StatusBadge status={record.status} /></td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{record.consentVersion}</td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`/admin/support/${encodeURIComponent(record.id)}`}
                        className="text-xs font-extrabold text-[#034ea2] hover:underline"
                      >
                        Xem xét
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">Không tìm thấy yêu cầu nào</p>
            <p className="mt-1 text-xs text-[#6b7080]">Hãy thử bộ lọc trạng thái khác hoặc kiểm tra lại sau.</p>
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
              if (!nextCursor) return
              setPreviousCursors((items) => [...items, cursor])
              setCursor(nextCursor)
            }}
          >
            Trang sau
          </button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-[#6b7080]">
        Email và số điện thoại được che một phần trong khu vực này. Mọi lượt xem và thay đổi yêu cầu đều được hệ thống Hỗ trợ ghi lại.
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
            : 'Không thể tải yêu cầu hỗ trợ này. Vui lòng thử lại.',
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
      setError(reason instanceof PublicApiError ? reason.message : 'Không thể thay đổi trạng thái yêu cầu.')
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
      setError(reason instanceof PublicApiError ? reason.message : 'Không thể lưu ghi chú nhân viên.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="support-case-heading">
      <a href="/admin/support" className="text-xs font-extrabold text-[#034ea2] hover:underline">
        ← Quay lại danh sách yêu cầu hỗ trợ
      </a>
      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>
            Thử lại
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#6b7080]" role="status">Đang tải yêu cầu…</p>
      ) : !record ? (
        <div className="mt-6 rounded-2xl border border-[#e3e7ef] bg-white p-8 text-center">
          <h1 id="support-case-heading" className="text-lg font-black">Không có yêu cầu</h1>
          <p className="mt-2 text-sm text-[#6b7080]">Yêu cầu có thể đã hết hạn lưu trữ hoặc bạn không có quyền truy cập.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">Yêu cầu hỗ trợ</p>
              <h1 id="support-case-heading" className="mt-2 text-2xl font-black tracking-tight">
                {record.id.slice(0, 8).toUpperCase()}
              </h1>
              <p className="mt-2 text-sm text-[#6b7080]">Gửi lúc {formatDate(record.createdAt)}</p>
            </div>
            <StatusBadge status={record.status} />
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              <article className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Nội dung từ khách hàng</h2>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#4d4d57]">{record.message}</p>
              </article>
              <article className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Ghi chú nhân viên</h2>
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
                  <p className="mt-3 text-sm text-[#6b7080]">Chưa có ghi chú nào của nhân viên.</p>
                )}
                {canAddNotes && (
                  <form className="mt-5 border-t border-[#ededf0] pt-5" onSubmit={addNote}>
                    <label className="block text-xs font-bold" htmlFor="support-note">Thêm ghi chú nhân viên</label>
                    <textarea
                      id="support-note"
                      name="note"
                      className="mt-2 min-h-28 w-full rounded-xl border border-[#d9d9de] p-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
                      maxLength={2000}
                      required
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value)
                        setNoteIdempotencyKey(createIdempotencyKey())
                      }}
                    />
                    <button className="admin-button admin-button-primary mt-3" disabled={pending || !note.trim()}>
                      {pending ? 'Đang lưu…' : 'Thêm ghi chú'}
                    </button>
                  </form>
                )}
              </article>
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Chi tiết yêu cầu</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Họ tên" value={record.name} />
                  <InfoRow label="Email" value={record.email} />
                  <InfoRow label="Số điện thoại" value={record.phone || 'Không cung cấp'} />
                  <InfoRow label="Phiên bản đồng ý" value={record.consentVersion} />
                  <InfoRow label="Thời điểm đồng ý" value={formatDate(record.consentedAt)} />
                  <InfoRow label="Lưu trữ đến" value={formatDate(record.retentionUntil)} />
                </dl>
              </section>

              {canManage && transitions[record.status].length > 0 && (
                <form className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm" onSubmit={changeStatus}>
                  <h2 className="text-sm font-extrabold">Cập nhật trạng thái</h2>
                  <label className="mt-4 block text-xs font-bold" htmlFor="support-case-status">
                    Chuyển sang
                  </label>
                  <select
                    id="support-case-status"
                    name="status"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
                    defaultValue={transitions[record.status][0]}
                  >
                    {transitions[record.status].map((item) => (
                      <option key={item} value={item}>{statusLabel(item)}</option>
                    ))}
                  </select>
                  <button className="admin-button admin-button-primary mt-4 w-full" disabled={pending}>
                    {pending ? 'Đang cập nhật…' : 'Lưu trạng thái'}
                  </button>
                </form>
              )}

              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Hoạt động</h2>
                {record.audit.length ? (
                  <ol className="mt-4 space-y-4">
                    {record.audit.map((event, index) => (
                      <li key={`${event.createdAt}-${index}`} className="border-l-2 border-[#e3e7ef] pl-3">
                        <p className="text-xs font-bold text-[#4d4d57]">{activityLabel(event.action)}</p>
                        {event.nextStatus && (
                          <p className="mt-1 text-[11px] text-[#6b7080]">
                            {event.previousStatus ? `${statusLabel(event.previousStatus)} → ` : ''}{statusLabel(event.nextStatus)}
                          </p>
                        )}
                        <p className="mt-1 text-[10px] text-[#85858e]">{formatDate(event.createdAt)}</p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-[#6b7080]">Chưa có hoạt động nào được ghi nhận.</p>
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
    spam: 'bg-[#f2f2f4] text-[#6b7080]',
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

const statusLabels: Record<SupportCaseStatus, string> = {
  new: 'Mới',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  spam: 'Spam',
}

function statusLabel(status: SupportCaseStatus): string {
  return statusLabels[status] ?? status.replace('_', ' ')
}

function activityLabel(action: string): string {
  const labels: Record<string, string> = {
    submitted: 'Khách hàng gửi yêu cầu',
    staff_viewed: 'Nhân viên đã xem yêu cầu',
    status_changed: 'Đã đổi trạng thái',
    note_added: 'Đã thêm ghi chú nhân viên',
    retention_purged: 'Yêu cầu đã bị xóa theo chính sách lưu trữ',
  }
  return labels[action] || 'Hoạt động của yêu cầu'
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
