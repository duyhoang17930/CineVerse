import { useState } from 'react'
import { PublicApiError } from '../../api/client'
import {
  createAdminCatalogContentVersion,
  createAdminCatalogMovieVersion,
  transitionAdminCatalogContent,
  transitionAdminCatalogMovie,
} from '../../api/admin'
import { discardAdminContentDraft, discardAdminMovieDraft } from '../../api/admin-catalog-media'
import { createIdempotencyKey } from '../../api/public-api'
import type { CatalogMovieStatus, AdminPermission } from '../../api/admin'
import type { AdminCatalogWorkflowCommand } from '@cineverse/contracts'
import { ConfirmDialog } from './ui'

type WorkflowAction = AdminCatalogWorkflowCommand['action']

export function CatalogWorkflowActions({
  recordId,
  recordType,
  status,
  updatedAt,
  permissions,
  onRefresh,
  version,
  publishedAt,
  versionHistory,
}: {
  recordId: string
  recordType: 'movie' | 'content'
  status: CatalogMovieStatus
  updatedAt: string
  permissions: AdminPermission[]
  onRefresh: () => void
  /** Version data used to decide whether the draft may be discarded. */
  version?: number
  publishedAt?: string | null
  versionHistory?: Array<{ version: number }>
}) {
  const [action, setAction] = useState<WorkflowAction | 'create_version' | null>(null)
  const [reasonCode, setReasonCode] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [discardOpen, setDiscardOpen] = useState(false)
  const [discardPending, setDiscardPending] = useState(false)
  const [discardError, setDiscardError] = useState<PublicApiError | string | null>(null)
  const [discardKey, setDiscardKey] = useState('')

  const canEdit = permissions.includes('catalog.content.edit')
  const canReview = permissions.includes('catalog.content.review')
  const canPublish = permissions.includes('catalog.content.publish')
  const canArchive = permissions.includes('catalog.content.archive')
  const options: Array<{ action: WorkflowAction | 'create_version'; label: string }> = []
  // Mirrors catalog.discard_staff_draft: an unpublished draft that is the newest version of
  // its group. The server re-checks every rule; this only hides an action that would fail.
  const canDiscard =
    canEdit &&
    (status === 'draft' || status === 'changes_requested') &&
    !publishedAt &&
    version !== undefined &&
    (versionHistory ?? []).every((entry) => entry.version <= version)
  const listPath = recordType === 'movie' ? '/admin/catalog/movies' : '/admin/catalog/content'

  if (status === 'draft' && canReview) {
    options.push({ action: 'submit_for_review', label: 'Gửi duyệt' })
  }
  if (status === 'changes_requested' && canReview) {
    options.push({ action: 'submit_for_review', label: 'Gửi duyệt lại' })
  }
  if (status === 'in_review') {
    if (canReview) options.push({ action: 'request_changes', label: 'Yêu cầu chỉnh sửa' })
    if (canEdit) options.push({ action: 'return_to_draft', label: 'Trả về bản nháp' })
    if (canPublish) options.push({ action: 'publish', label: 'Xuất bản' })
  }
  if (status === 'published') {
    if (canEdit) options.push({ action: 'create_version', label: 'Tạo phiên bản mới' })
    if (canArchive) options.push({ action: 'archive', label: 'Lưu trữ' })
  }

  const intentLabel =
    action === 'create_version'
      ? 'Tạo phiên bản nháp mới'
      : action
        ? (options.find((option) => option.action === action)?.label ?? 'Xác nhận thay đổi quy trình')
        : ''
  const confirmationLabel =
    action === 'publish'
      ? 'Tôi đã xem xét bản ghi này và đồng ý xuất bản.'
      : action === 'archive'
        ? 'Tôi hiểu rằng bản ghi không thể thay đổi này sẽ được lưu trữ.'
        : action === 'create_version'
          ? 'Tạo một bản nháp riêng và giữ nguyên phiên bản đã xuất bản này.'
          : 'Tôi hiểu rằng thay đổi quy trình này sẽ được ghi vào lịch sử kiểm tra.'

  async function discardDraft() {
    setDiscardPending(true)
    setDiscardError(null)
    try {
      const input = { expectedUpdatedAt: updatedAt }
      if (recordType === 'movie') {
        await discardAdminMovieDraft(recordId, input, discardKey)
      } else {
        await discardAdminContentDraft(recordId, input, discardKey)
      }
      window.location.assign(listPath)
    } catch (reason) {
      setDiscardError(
        reason instanceof PublicApiError ? reason : 'Không thể hủy bản nháp. Vui lòng thử lại.',
      )
      setDiscardPending(false)
    }
  }

  async function execute() {
    if (!action || !reasonCode.trim() || !confirmed) return
    setPending(true)
    setError('')
    setNotice('')
    try {
      if (action === 'create_version') {
        const result =
          recordType === 'movie'
            ? await createAdminCatalogMovieVersion(recordId, {
                expectedUpdatedAt: updatedAt,
                reasonCode: reasonCode.trim(),
              })
            : await createAdminCatalogContentVersion(recordId, {
                expectedUpdatedAt: updatedAt,
                reasonCode: reasonCode.trim(),
              })
        window.location.assign(
          `/admin/catalog/${recordType === 'movie' ? 'movies' : 'content'}/${encodeURIComponent(result.data.id)}/edit`,
        )
        return
      }
      const command: AdminCatalogWorkflowCommand = {
        action,
        expectedUpdatedAt: updatedAt,
        reasonCode: reasonCode.trim(),
      }
      if (recordType === 'movie') {
        await transitionAdminCatalogMovie(recordId, command)
      } else {
        await transitionAdminCatalogContent(recordId, command)
      }
      setNotice(`Đã hoàn tất: ${intentLabel}.`)
      setAction(null)
      setReasonCode('')
      setConfirmed(false)
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Không thể hoàn tất thao tác danh mục. Vui lòng thử lại.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="rounded-2xl border border-[#cfe0f5] bg-[#fffaf5] p-5">
      <h2 className="text-sm font-extrabold">Thao tác quy trình</h2>
      <p className="mt-2 text-xs leading-5 text-[#6b7080]">
        Mỗi thao tác dùng một quyền nhân viên riêng và được ghi vào lịch sử kiểm tra của danh mục.
        Phiên bản đã xuất bản được giữ nguyên; mọi chỉnh sửa bắt đầu từ một phiên bản nháp mới.
      </p>
      {options.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.action}
              className={
                option.action === 'publish' || option.action === 'archive'
                  ? 'admin-button admin-button-primary'
                  : 'admin-button admin-button-secondary'
              }
              type="button"
              onClick={() => {
                setAction(option.action)
                setReasonCode('')
                setConfirmed(false)
                setError('')
                setNotice('')
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#6b7080]">
          Không có thao tác quy trình nào khả dụng với trạng thái này và quyền hiện tại của bạn.
        </p>
      )}
      {canDiscard && (
        <div className="mt-4 border-t border-[#ecdccb] pt-4">
          <button
            className="admin-button admin-button-ghost-danger"
            type="button"
            onClick={() => {
              setDiscardKey(createIdempotencyKey())
              setDiscardError(null)
              setDiscardOpen(true)
            }}
          >
            Hủy bản nháp
          </button>
        </div>
      )}
      <ConfirmDialog
        open={discardOpen}
        title="Hủy bản nháp này?"
        body={
          <>
            {recordType === 'movie' ? 'Bản nháp phim' : 'Bản nháp nội dung'} này sẽ bị xóa vĩnh viễn
            cùng thể loại, ê-kíp, liên kết ảnh và tham chiếu media của nó. Thao tác không thể hoàn
            tác. Lịch sử kiểm tra vẫn được giữ lại và ghi nhận việc hủy bản nháp.
            {versionHistory && versionHistory.length > 1
              ? ' Các phiên bản đã xuất bản hoặc đã lưu trữ khác không bị ảnh hưởng.'
              : ''}
          </>
        }
        confirmLabel="Hủy bản nháp"
        cancelLabel="Giữ bản nháp"
        tone="danger"
        pending={discardPending}
        error={discardError}
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => void discardDraft()}
      />
      {action && (
        <div className="mt-4 rounded-xl border border-[#cfe0f5] bg-white p-4">
          <h3 className="text-xs font-extrabold">{intentLabel}</h3>
          <label className="mt-3 block text-xs font-bold">
            Mã lý do đã duyệt
            <input
              className="mt-1.5 block h-10 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
              value={reasonCode}
              onChange={(event) => setReasonCode(event.target.value)}
              maxLength={80}
              pattern="[A-Za-z0-9._:-]{1,80}"
              autoComplete="off"
              required
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#55555f]">
            <input
              className="mt-0.5 accent-[#034ea2]"
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>{confirmationLabel}</span>
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              className="admin-button admin-button-primary"
              type="button"
              disabled={pending || !reasonCode.trim() || !confirmed}
              onClick={() => void execute()}
            >
              {pending ? 'Đang lưu…' : `Xác nhận: ${intentLabel.toLowerCase()}`}
            </button>
            <button
              className="admin-button admin-button-secondary"
              type="button"
              disabled={pending}
              onClick={() => setAction(null)}
            >
              Hủy
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-3 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-3 text-xs text-green-800" role="status">
          {notice}
        </p>
      )}
    </section>
  )
}
