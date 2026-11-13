import { useState } from 'react'
import type { AdminPermission } from '../../../api/admin'
import {
  listAdminBookingOfferAudit,
  type AdminBookingOfferAuditEvent,
} from '../../../api/admin-booking'
import { Drawer, ErrorNotice, LoadingRows, StatusBadge, useAdminResource } from '../ui'

export interface OfferPermissions {
  canManage: boolean
  canPublish: boolean
}

export function offerPermissions(permissions: AdminPermission[]): OfferPermissions {
  return {
    canManage: permissions.includes('booking.offers.manage'),
    canPublish: permissions.includes('booking.offers.publish'),
  }
}

export const offerStatusLabels: Record<string, string> = {
  draft: 'Bản nháp',
  published: 'Đã xuất bản',
  archived: 'Đã lưu trữ',
}

export const orderStatusLabels: Record<string, string> = {
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  confirmed: 'Đã xác nhận',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn',
  reconciliation: 'Cần đối soát',
}

export function OfferStatusBadge({ status, current }: { status: string; current?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusBadge status={status} label={offerStatusLabels[status] ?? status} />
      {current && (
        <span className="rounded-full bg-[#e8f0fb] px-2 py-0.5 text-[10px] font-extrabold text-[#034ea2]">
          Đang áp dụng
        </span>
      )}
    </span>
  )
}

/** vi-VN date/time for staff tables. */
export function viDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

export function viNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value)
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

export const localeOptions = [
  { value: '', label: 'Tất cả ngôn ngữ' },
  { value: 'vi', label: 'Tiếng Việt (vi)' },
  { value: 'en', label: 'Tiếng Anh (en)' },
]

export const statusOptions = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'draft', label: 'Bản nháp' },
  { value: 'published', label: 'Đã xuất bản' },
  { value: 'archived', label: 'Đã lưu trữ' },
]

/** Parses a non-negative integer VND amount typed by staff ("90.000", "90000"). */
export function parseAmount(value: string): number | null {
  const digits = value.replace(/[.\s,_]/g, '')
  if (!/^\d{1,15}$/.test(digits)) return null
  return Number(digits)
}

const auditActionLabels: Record<string, string> = {
  created: 'Tạo bản nháp',
  updated: 'Cập nhật bản nháp',
  deleted: 'Xóa bản nháp',
  published: 'Xuất bản',
  archived: 'Lưu trữ',
  superseded: 'Rút ngắn hiệu lực (bị thay thế)',
}

const fieldLabels: Record<string, string> = {
  label: 'tên',
  amount: 'giá',
  currency: 'tiền tệ',
  valid_from: 'bắt đầu',
  valid_until: 'kết thúc',
  source_owner: 'nguồn',
  source_reference: 'tham chiếu',
  status: 'trạng thái',
  published_at: 'thời điểm xuất bản',
  archived_at: 'thời điểm lưu trữ',
  voucher_code: 'mã voucher',
  version: 'phiên bản',
  discount_type: 'loại giảm',
  discount_value: 'mức giảm',
  maximum_discount: 'giảm tối đa',
  minimum_ticket_subtotal: 'giá trị vé tối thiểu',
  maximum_redemptions: 'tổng lượt',
  maximum_per_member: 'lượt mỗi thành viên',
  funding_owner: 'đơn vị tài trợ',
}

export function OfferHistoryDrawer({
  target,
  onClose,
}: {
  target: {
    entityType: 'concession_price' | 'promotion_campaign'
    id: string
    title: string
  } | null
  onClose: () => void
}) {
  return (
    <Drawer
      open={target !== null}
      title="Lịch sử thay đổi"
      description={target?.title}
      onClose={onClose}
    >
      {target && <OfferHistory entityType={target.entityType} id={target.id} />}
    </Drawer>
  )
}

function OfferHistory({
  entityType,
  id,
}: {
  entityType: 'concession_price' | 'promotion_campaign'
  id: string
}) {
  const history = useAdminResource(
    () => listAdminBookingOfferAudit(entityType, id),
    [entityType, id],
    'Không tải được lịch sử thay đổi.',
  )
  if (history.loading && !history.data) return <LoadingRows rows={3} />
  if (history.error) return <ErrorNotice error={history.error} />
  const events: AdminBookingOfferAuditEvent[] = history.data?.data ?? []
  if (!events.length) {
    return <p className="text-sm text-[#6b7080]">Chưa có thay đổi nào được ghi nhận.</p>
  }
  return (
    <ol className="space-y-3">
      {events.map((event) => (
        <li key={event.id} className="rounded-xl border border-[#e3e7ef] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-[#1f2433]">
              {auditActionLabels[event.action] ?? event.action}
              <span className="ml-2 text-xs font-bold text-[#6b7080]">v{event.version}</span>
            </p>
            <span className="text-xs text-[#6b7080]">{viDateTime(event.occurredAt)}</span>
          </div>
          {event.changedFields.length > 0 && (
            <p className="mt-1 text-xs text-[#6b7080]">
              Trường thay đổi:{' '}
              {event.changedFields.map((field) => fieldLabels[field] ?? field).join(', ')}
            </p>
          )}
          <p className="mt-1 font-mono text-[10px] text-[#8a90a0]">
            {event.actorId ? `Nhân viên ${shortId(event.actorId)}` : 'Hệ thống / dữ liệu mẫu'}
            {event.requestId ? ` · Yêu cầu ${shortId(event.requestId)}` : ''}
          </p>
        </li>
      ))}
    </ol>
  )
}

/** Small shared state for a confirm dialog bound to one row + action. */
export function useConfirmTarget<T>() {
  const [target, setTarget] = useState<T | null>(null)
  return { target, open: (value: T) => setTarget(value), close: () => setTarget(null) }
}

export function UsageMeter({ used, maximum }: { used: number; maximum: number }) {
  const percent = maximum > 0 ? Math.min(100, (used / maximum) * 100) : 0
  const color = percent >= 90 ? '#d03b3b' : percent >= 70 ? '#f58020' : '#034ea2'
  return (
    <div className="min-w-32">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-extrabold tabular-nums text-[#1f2433]">
          {viNumber(used)} / {viNumber(maximum)}
        </span>
        <span className="tabular-nums text-[#6b7080]">
          {percent.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%
        </span>
      </div>
      <div
        className="mt-1 h-1.5 rounded-full bg-[#eef1f6]"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={maximum}
        aria-valuenow={used}
        aria-label="Mức sử dụng"
      >
        <div className="h-full rounded-full" style={{ width: `${percent}%`, background: color }} />
      </div>
    </div>
  )
}
