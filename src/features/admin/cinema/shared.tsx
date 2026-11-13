import { useState, type ReactNode } from 'react'
import type { AdminPermission } from '../../../api/admin'
import {
  listAdminCinemaAudit,
  type AdminCinemaStatus,
  type AdminCinemaWorkflowAction,
} from '../../../api/admin-cinema'
import type { AdminCinemaEntity, AdminCinemaStatusCounts } from '@cineverse/contracts'
import {
  ConfirmDialog,
  Field,
  StatusBadge,
  inputClass,
  statusColors,
  statusTone,
  useAdminMutation,
  useAdminResource,
  type ChartDatum,
} from '../ui'

export const cinemaStatuses: AdminCinemaStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export const statusLabels: Record<string, string> = {
  draft: 'Nháp',
  in_review: 'Chờ duyệt',
  changes_requested: 'Cần chỉnh sửa',
  published: 'Đã xuất bản',
  archived: 'Đã lưu trữ',
  open: 'Đang mở bán',
  closed: 'Tạm đóng bán',
  cancelled: 'Đã hủy',
  deleted: 'Đã xóa',
}

export const weekdayLabels = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

export function statusLabel(status: string): string {
  return statusLabels[status] ?? status
}

export function CinemaStatusBadge({ status }: { status: string }) {
  return <StatusBadge status={status} label={statusLabel(status)} />
}

export function hasPermission(permissions: AdminPermission[], permission: AdminPermission) {
  return permissions.includes(permission)
}

export function statusCountDatums(counts: Partial<AdminCinemaStatusCounts>): ChartDatum[] {
  return cinemaStatuses.map((status) => ({
    label: statusLabel(status),
    value: counts[status] ?? 0,
    color: statusColors[statusTone(status)],
  }))
}

export function countStatuses<T extends { status: string }>(rows: T[]): Partial<AdminCinemaStatusCounts> {
  const counts: Partial<AdminCinemaStatusCounts> = {}
  for (const row of rows) {
    const key = row.status as keyof AdminCinemaStatusCounts
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

export function StatusSelect({
  value,
  onChange,
  label = 'Trạng thái',
}: {
  value: AdminCinemaStatus | ''
  onChange: (value: AdminCinemaStatus | '') => void
  label?: string
}) {
  return (
    <Field label={label} className="w-44">
      <select
        className={inputClass}
        value={value}
        onChange={(event) => onChange(event.target.value as AdminCinemaStatus | '')}
      >
        <option value="">Tất cả trạng thái</option>
        {cinemaStatuses.map((status) => (
          <option key={status} value={status}>
            {statusLabel(status)}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function formatDateTimeVi(value: string | null | undefined, timeZone?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  })
}

export function formatTimeVi(value: string, timeZone?: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  })
}

export function formatDateVi(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

/* ------------------------------------------------------- workflow actions */

const actionCopy: Record<
  AdminCinemaWorkflowAction | 'delete',
  { label: string; title: string; body: string; confirm: string; danger?: boolean }
> = {
  submit: {
    label: 'Gửi duyệt',
    title: 'Gửi bản ghi đi duyệt?',
    body: 'Bản ghi sẽ chuyển sang trạng thái chờ duyệt và tạm khóa chỉnh sửa.',
    confirm: 'Gửi duyệt',
  },
  request_changes: {
    label: 'Yêu cầu chỉnh sửa',
    title: 'Yêu cầu chỉnh sửa?',
    body: 'Bản ghi sẽ được trả lại cho người soạn để chỉnh sửa.',
    confirm: 'Yêu cầu chỉnh sửa',
  },
  return_to_draft: {
    label: 'Trả về nháp',
    title: 'Trả bản ghi về nháp?',
    body: 'Bản ghi sẽ trở lại trạng thái nháp để có thể chỉnh sửa.',
    confirm: 'Trả về nháp',
  },
  publish: {
    label: 'Xuất bản',
    title: 'Xuất bản bản ghi?',
    body: 'Bản ghi sẽ hiển thị công khai. Sau khi xuất bản, chỉ có thể sửa các thông tin mô tả hoặc lưu trữ.',
    confirm: 'Xuất bản',
  },
  archive: {
    label: 'Lưu trữ',
    title: 'Lưu trữ bản ghi?',
    body: 'Bản ghi sẽ ngừng hiển thị và không thể chỉnh sửa nữa. Lịch sử vẫn được giữ lại.',
    confirm: 'Lưu trữ',
    danger: true,
  },
  delete: {
    label: 'Xóa nháp',
    title: 'Xóa vĩnh viễn bản nháp?',
    body: 'Chỉ bản nháp chưa từng xuất bản và chưa được tham chiếu mới có thể xóa. Không thể hoàn tác.',
    confirm: 'Xóa',
    danger: true,
  },
}

export function availableWorkflowActions(status: AdminCinemaStatus): AdminCinemaWorkflowAction[] {
  switch (status) {
    case 'draft':
      return ['publish', 'submit']
    case 'changes_requested':
      return ['publish', 'submit', 'return_to_draft']
    case 'in_review':
      return ['publish', 'request_changes', 'return_to_draft']
    case 'published':
      return ['archive']
    default:
      return []
  }
}

/**
 * Lifecycle buttons for one record with a confirmation step. Publish/archive/submit go through
 * the owner service; "Xóa nháp" appears only for never-published drafts.
 */
export function WorkflowActions({
  status,
  publishedAt,
  canManage,
  canPublish = canManage,
  onCommand,
  onDelete,
  onDone,
  size = 'sm',
  extra,
}: {
  status: AdminCinemaStatus
  publishedAt?: string | null
  canManage: boolean
  canPublish?: boolean
  onCommand: (action: AdminCinemaWorkflowAction) => Promise<unknown>
  onDelete?: () => Promise<unknown>
  onDone: (action: AdminCinemaWorkflowAction | 'delete') => void
  size?: 'sm' | 'md'
  extra?: ReactNode
}) {
  const [pendingAction, setPendingAction] = useState<AdminCinemaWorkflowAction | 'delete' | null>(null)
  const mutation = useAdminMutation()
  if (!canManage && !canPublish) return extra ? <>{extra}</> : null
  const actions = availableWorkflowActions(status).filter((action) =>
    action === 'publish' ? canPublish : canManage,
  )
  const showDelete = Boolean(onDelete) && canManage && status === 'draft' && !publishedAt
  const sizeClass = size === 'sm' ? 'admin-button-sm' : ''
  const copy = pendingAction ? actionCopy[pendingAction] : null

  async function confirm() {
    if (!pendingAction) return
    const action = pendingAction
    const result = await mutation.run(() =>
      action === 'delete' ? onDelete!() : onCommand(action),
    )
    if (result !== undefined) {
      setPendingAction(null)
      onDone(action)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2" onClick={(event) => event.stopPropagation()}>
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          className={`admin-button ${action === 'publish' ? 'admin-button-primary' : action === 'archive' ? 'admin-button-ghost-danger' : 'admin-button-secondary'} ${sizeClass}`}
          onClick={() => {
            mutation.setError(null)
            setPendingAction(action)
          }}
        >
          {actionCopy[action].label}
        </button>
      ))}
      {showDelete && (
        <button
          type="button"
          className={`admin-button admin-button-ghost-danger ${sizeClass}`}
          onClick={() => {
            mutation.setError(null)
            setPendingAction('delete')
          }}
        >
          {actionCopy.delete.label}
        </button>
      )}
      {extra}
      <ConfirmDialog
        open={Boolean(copy)}
        title={copy?.title ?? ''}
        body={copy?.body}
        confirmLabel={copy?.confirm ?? ''}
        tone={copy?.danger ? 'danger' : 'primary'}
        pending={mutation.pending}
        error={mutation.error}
        onConfirm={() => void confirm()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  )
}

/* ---------------------------------------------------------------- audit */

const auditActionLabels: Record<string, string> = {
  created: 'Tạo mới',
  updated: 'Cập nhật',
  deleted: 'Xóa',
  submitted: 'Gửi duyệt',
  changes_requested: 'Yêu cầu chỉnh sửa',
  published: 'Xuất bản',
  archived: 'Lưu trữ',
  reopened: 'Trả về nháp',
  sales_open: 'Mở bán vé',
  sales_closed: 'Đóng bán vé',
  sales_cancelled: 'Hủy suất chiếu',
}

const reasonLabels: Record<string, string> = {
  'gallery.added': 'thêm ảnh vào thư viện',
  'gallery.removed': 'gỡ ảnh khỏi thư viện',
  'gallery.reordered': 'sắp xếp lại thư viện ảnh',
  'gallery.media_updated': 'cập nhật thông tin ảnh',
}

export function CinemaAuditList({
  entityType,
  entityId,
  reloadKey,
}: {
  entityType: AdminCinemaEntity
  entityId: string
  reloadKey?: unknown
}) {
  const audit = useAdminResource(
    () => listAdminCinemaAudit(entityType, entityId),
    [entityType, entityId, reloadKey],
    'Không tải được lịch sử thay đổi.',
  )
  if (audit.loading && !audit.data) return <p className="text-xs text-[#6b7080]">Đang tải lịch sử…</p>
  if (audit.error) return <p className="text-xs text-[#d03b3b]">{audit.error}</p>
  const events = audit.data?.data ?? []
  if (!events.length) return <p className="text-xs text-[#6b7080]">Chưa có sự kiện nào.</p>
  return (
    <ol className="space-y-3">
      {events.map((event) => (
        <li key={event.id} className="border-l-2 border-[#cfe0f5] pl-3 text-xs">
          <p className="font-bold text-[#1f2433]">{auditActionLabels[event.action] ?? event.action}</p>
          <p className="mt-0.5 text-[#6b7080]">
            {formatDateTimeVi(event.occurredAt)}
            {event.fromStatus ? ` · ${statusLabel(event.fromStatus)} → ${statusLabel(event.toStatus)}` : ''}
            {event.reasonCode ? ` · ${reasonLabels[event.reasonCode] ?? `lý do: ${event.reasonCode}`}` : ''}
          </p>
          {event.actorId && <p className="mt-0.5 font-mono text-[10px] text-[#9aa1b1]">{event.actorId}</p>}
        </li>
      ))}
    </ol>
  )
}

export function Chips({ items }: { items: string[] }) {
  if (!items.length) return <span className="text-xs text-[#8a90a0]">—</span>
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-[#f1f6fd] px-2.5 py-1 text-[11px] font-bold text-[#034ea2]">
          {item}
        </span>
      ))}
    </span>
  )
}
