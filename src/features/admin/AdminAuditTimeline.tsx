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
          reason instanceof PublicApiError ? reason.message : 'Không thể tải lịch sử thao tác của nhân viên.',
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
    <section className="mt-5 rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-sm font-extrabold">Lịch sử thao tác</h2>
      {loading ? (
        <p className="mt-4 text-sm text-[#6b7080]" role="status">
          Đang tải lịch sử thao tác…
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

const actionLabels: Record<AdminCatalogAuditEvent['action'], string> = {
  created: 'Tạo mới',
  updated: 'Cập nhật',
  submitted: 'Gửi duyệt',
  changes_requested: 'Yêu cầu chỉnh sửa',
  published: 'Xuất bản',
  archived: 'Lưu trữ',
  reopened: 'Mở lại bản nháp',
  discarded: 'Hủy bản nháp',
  media_linked: 'Gắn ảnh',
  media_unlinked: 'Gỡ ảnh',
  media_rights_approved: 'Duyệt bản quyền ảnh',
  media_rights_rejected: 'Từ chối bản quyền ảnh',
  media_rights_expired: 'Bản quyền ảnh hết hạn',
}
const resultLabels: Record<AdminCatalogAuditEvent['result'], string> = { accepted: 'Đã chấp nhận' }

/** Presents approved audit metadata without raw request or before/after payloads. */
export function AdminAuditTimeline({ events }: { events: AdminCatalogAuditEvent[] }) {
  if (!events.length) {
    return (
      <p className="rounded-xl border border-dashed border-[#d7d7dc] px-4 py-6 text-sm text-[#6b7080]">
        Chưa có thao tác nào của nhân viên được ghi nhận cho mục này.
      </p>
    )
  }

  return (
    <ol className="divide-y divide-[#ededf0]">
      {events.map((event) => (
        <li key={event.id} className="py-4 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-extrabold text-[#292930]">
              {actionLabels[event.action] ?? event.action}
            </p>
            <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-800">
              {resultLabels[event.result] ?? event.result}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#696973]">
            {event.target} · {event.actorLabel} · {event.permission ?? 'Không ghi nhận quyền'}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#85858e]">
            <time dateTime={event.occurredAt}>{formatAuditTime(event.occurredAt)}</time>
            {event.reasonCode && <span>Lý do: {event.reasonCode}</span>}
            {event.requestId && <span>Mã yêu cầu: {event.requestId}</span>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function formatAuditTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString('vi-VN')
}
