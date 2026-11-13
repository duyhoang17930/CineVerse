import { useEffect, useRef, useState, type FormEvent } from 'react'
import type {
  AdminCatalogMediaAsset,
  AdminCatalogMediaRightsCommand,
  AdminCatalogMediaUploadMetadata,
} from '@cineverse/contracts'
import {
  reviewAdminCatalogMediaRights,
  unlinkAdminCatalogContentArtwork,
  unlinkAdminCatalogMovieArtwork,
  uploadAdminCatalogContentArtwork,
  uploadAdminCatalogMovieArtwork,
  type AdminPermission,
  type CatalogMovieStatus,
} from '../../api/admin'
import { PublicApiError } from '../../api/client'

export interface CatalogMediaItem {
  id: string
  variant: AdminCatalogMediaAsset['variant']
  altText: string
  mediaType: AdminCatalogMediaAsset['mediaType']
  width: number | null
  height: number | null
  rightsStatus: AdminCatalogMediaAsset['rightsStatus']
  rightsOwner: string | null
  licenseReference: string | null
  rightsStart: string | null
  rightsEnd: string | null
  updatedAt: string
  previewUrl?: string | null
}

type EntityType = 'movie' | 'content'

const variantLabels: Record<string, string> = {
  poster: 'Poster',
  landscape: 'Ảnh ngang',
  hero: 'Ảnh nổi bật',
  cover: 'Ảnh bìa',
  inline: 'Ảnh trong bài',
}

const rightsStatusLabels: Record<string, string> = {
  unverified: 'Chưa xác minh',
  approved: 'Đã duyệt',
  rejected: 'Bị từ chối',
  expired: 'Hết hạn',
}

export function CatalogMediaManager({
  entityType,
  recordId,
  status,
  updatedAt,
  artworks,
  permissions,
  onRefresh,
}: {
  entityType: EntityType
  recordId: string
  status: CatalogMovieStatus
  updatedAt: string
  artworks: CatalogMediaItem[]
  permissions: AdminPermission[]
  onRefresh: () => void
}) {
  const canUpload = permissions.includes('catalog.media.upload')
  const canReview = permissions.includes('catalog.media.rights')
  const canEdit = permissions.includes('catalog.content.edit')
  const editable = ['draft', 'changes_requested'].includes(status)
  const variants = entityType === 'movie' ? ['poster', 'landscape', 'hero'] : ['cover', 'inline']
  const [variant, setVariant] = useState(variants[0]!)
  const [altText, setAltText] = useState('')
  const [rightsOwner, setRightsOwner] = useState('')
  const [licenseReference, setLicenseReference] = useState('')
  const [rightsStart, setRightsStart] = useState('')
  const [rightsEnd, setRightsEnd] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [reasonCode, setReasonCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const urls = useRef<string[]>([])

  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || !editable) return
    setBusy(true)
    setError('')
    setNotice('')
    const metadata: AdminCatalogMediaUploadMetadata = {
      variant: variant as AdminCatalogMediaUploadMetadata['variant'],
      altText: altText.trim(),
      rightsOwner: rightsOwner.trim(),
      licenseReference: licenseReference.trim(),
      rightsStart: rightsStart ? new Date(`${rightsStart}T00:00:00.000Z`).toISOString() : null,
      rightsEnd: rightsEnd ? new Date(`${rightsEnd}T00:00:00.000Z`).toISOString() : null,
      expectedUpdatedAt: updatedAt,
    }
    try {
      const result =
        entityType === 'movie'
          ? await uploadAdminCatalogMovieArtwork(recordId, file, metadata)
          : await uploadAdminCatalogContentArtwork(recordId, file, metadata)
      const preview = URL.createObjectURL(file)
      urls.current.push(preview)
      setPreviews((current) => ({ ...current, [result.data.id]: preview }))
      setNotice(
        'Đã tải ảnh lên dưới dạng ảnh nháp riêng tư. Ảnh sẽ hiển thị công khai sau khi bản quyền được duyệt và nội dung được xuất bản.',
      )
      setFile(null)
      setAltText('')
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError ? reason.message : 'Không thể tải ảnh lên.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function review(item: CatalogMediaItem, action: AdminCatalogMediaRightsCommand['action']) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await reviewAdminCatalogMediaRights(item.id, {
        action,
        expectedUpdatedAt: item.updatedAt,
        reasonCode: reasonCode.trim(),
      })
      setNotice(
        action === 'approve'
          ? 'Đã duyệt bản quyền ảnh.'
          : action === 'reject'
            ? 'Đã từ chối bản quyền ảnh.'
            : 'Đã đánh dấu bản quyền ảnh hết hạn.',
      )
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Không thể lưu quyết định về bản quyền.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function unlink(item: CatalogMediaItem) {
    if (!editable || !canEdit) return
    if (
      !window.confirm(
        'Gỡ ảnh này khỏi bản nháp? Tệp gốc và lịch sử kiểm tra vẫn được giữ lại.',
      )
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const command = { expectedUpdatedAt: updatedAt, reasonCode: 'draft_media_unlink' }
      if (entityType === 'movie') await unlinkAdminCatalogMovieArtwork(recordId, item.id, command)
      else await unlinkAdminCatalogContentArtwork(recordId, item.id, command)
      setNotice('Đã gỡ ảnh khỏi bản nháp. Tệp và lịch sử vẫn được giữ lại.')
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Không thể gỡ ảnh khỏi bản nháp này.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold">Hình ảnh và bản quyền</h2>
          <p className="mt-1 text-xs leading-5 text-[#6b7080]">
            Ảnh riêng tư chỉ được hiển thị công khai khi bản quyền đã duyệt còn hiệu lực.
          </p>
        </div>
        <span className="rounded-full bg-[#f5f5f6] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#686873]">
          {artworks.length} ảnh
        </span>
      </div>

      {(error || notice) && (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-xs ${error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-800'}`}
          role={error ? 'alert' : 'status'}
        >
          {error || notice}
        </p>
      )}

      {artworks.length ? (
        <div className="mt-4 space-y-3">
          {artworks.map((item) => (
            <article key={item.id} className="rounded-xl bg-[#f8f8f9] p-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                {(previews[item.id] || item.previewUrl) && (
                  <img
                    src={previews[item.id] || item.previewUrl || ''}
                    alt={item.altText}
                    className="h-24 w-32 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold capitalize">
                        {variantLabels[item.variant] ?? item.variant}
                      </p>
                      <p className="mt-1 text-xs text-[#666671]">Văn bản thay thế: {item.altText}</p>
                    </div>
                    <RightsBadge
                      status={
                        item.rightsStatus === 'approved' &&
                        item.rightsEnd !== null &&
                        Date.parse(item.rightsEnd) <= Date.now()
                          ? 'expired'
                          : item.rightsStatus
                      }
                    />
                  </div>
                  <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <InfoRow label="Chủ sở hữu bản quyền" value={item.rightsOwner || 'Chưa ghi nhận'} />
                    <InfoRow
                      label="Mã giấy phép"
                      value={item.licenseReference || 'Chưa ghi nhận'}
                    />
                    <InfoRow
                      label="Kích thước ảnh"
                      value={
                        item.width && item.height
                          ? `${item.width} × ${item.height} px`
                          : 'Chưa ghi nhận'
                      }
                    />
                    <InfoRow
                      label="Bản quyền bắt đầu"
                      value={item.rightsStart ? formatDate(item.rightsStart) : 'Không có ngày bắt đầu'}
                    />
                    <InfoRow
                      label="Bản quyền kết thúc"
                      value={item.rightsEnd ? formatDate(item.rightsEnd) : 'Không có ngày kết thúc'}
                    />
                  </dl>
                </div>
              </div>
              {canReview && item.rightsStatus === 'unverified' && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e6e6e9] pt-3">
                  <input
                    aria-label="Mã lý do quyết định bản quyền"
                    className="admin-input min-w-48 flex-1"
                    placeholder="Mã lý do (bắt buộc)"
                    value={reasonCode}
                    onChange={(event) => setReasonCode(event.target.value)}
                  />
                  <button
                    className="admin-button admin-button-secondary"
                    disabled={busy || !reasonCode.trim()}
                    onClick={() => void review(item, 'reject')}
                  >
                    Từ chối bản quyền
                  </button>
                  <button
                    className="admin-button admin-button-primary"
                    disabled={busy || !reasonCode.trim()}
                    onClick={() => void review(item, 'approve')}
                  >
                    Duyệt bản quyền
                  </button>
                </div>
              )}
              {canReview &&
                item.rightsStatus !== 'expired' &&
                item.rightsEnd !== null &&
                Date.parse(item.rightsEnd) <= Date.now() && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e6e6e9] pt-3">
                    <input
                      aria-label="Mã lý do hết hạn bản quyền"
                      className="admin-input min-w-48 flex-1"
                      placeholder="Mã lý do (bắt buộc)"
                      value={reasonCode}
                      onChange={(event) => setReasonCode(event.target.value)}
                    />
                    <button
                      className="admin-button admin-button-secondary"
                      disabled={busy || !reasonCode.trim()}
                      onClick={() => void review(item, 'expire')}
                    >
                      Đánh dấu hết hạn bản quyền
                    </button>
                  </div>
                )}
              {canEdit && editable && (
                <div className="mt-4 flex justify-end border-t border-[#e6e6e9] pt-3">
                  <button
                    className="text-xs font-bold text-red-700 underline"
                    disabled={busy}
                    onClick={() => void unlink(item)}
                  >
                    Gỡ khỏi bản nháp
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-[#f8f8f9] p-4 text-xs text-[#6b7080]">
          Chưa có ảnh nào được liên kết với bản ghi này.
        </p>
      )}

      {canUpload && editable && (
        <form
          className="mt-5 space-y-4 border-t border-[#ededf0] pt-5"
          onSubmit={(event) => void upload(event)}
        >
          <div>
            <h3 className="text-xs font-extrabold">Tải ảnh lên bản nháp này</h3>
            <p className="mt-1 text-xs text-[#6b7080]">
              JPEG, PNG, WebP hoặc AVIF · tối đa 15 MB. Tệp mới tải lên sẽ ở chế độ riêng tư cho đến khi
              được duyệt.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-[#55555f]">
              <span>Vị trí ảnh</span>
              <select
                className="admin-input w-full"
                value={variant}
                onChange={(event) => setVariant(event.target.value)}
              >
                {variants.map((item) => (
                  <option key={item} value={item}>
                    {variantLabels[item] ?? item}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#55555f]">
              <span>Tệp ảnh</span>
              <input
                className="admin-input w-full"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null
                  setFile(selected && selected.size <= 15 * 1024 * 1024 ? selected : null)
                  if (selected && selected.size > 15 * 1024 * 1024)
                    setError('Hãy chọn ảnh có dung lượng không quá 15 MB.')
                  else setError('')
                }}
                required
              />
            </label>
            <TextField
              label="Văn bản thay thế"
              value={altText}
              onChange={setAltText}
              required
              maxLength={300}
            />
            <TextField
              label="Chủ sở hữu bản quyền"
              value={rightsOwner}
              onChange={setRightsOwner}
              required
              maxLength={200}
            />
            <TextField
              label="Mã giấy phép"
              value={licenseReference}
              onChange={setLicenseReference}
              required
              maxLength={500}
            />
            <TextField
              label="Bản quyền bắt đầu (không bắt buộc)"
              value={rightsStart}
              onChange={setRightsStart}
              type="date"
            />
            <TextField
              label="Bản quyền kết thúc (không bắt buộc)"
              value={rightsEnd}
              onChange={setRightsEnd}
              type="date"
            />
          </div>
          <button
            className="admin-button admin-button-primary"
            type="submit"
            disabled={busy || !file}
          >
            {busy ? 'Đang lưu…' : 'Tải ảnh lên'}
          </button>
        </form>
      )}
      {canUpload && !editable && (
        <p className="mt-4 border-t border-[#ededf0] pt-4 text-xs text-[#6b7080]">
          Chỉ có thể thêm ảnh khi bản ghi đang là bản nháp hoặc cần chỉnh sửa.
        </p>
      )}
    </section>
  )
}

function TextField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  maxLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
  maxLength?: number
}) {
  return (
    <label className="space-y-1 text-xs font-semibold text-[#55555f]">
      <span>{label}</span>
      <input
        className="admin-input w-full"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        maxLength={maxLength}
      />
    </label>
  )
}

function RightsBadge({ status }: { status: CatalogMediaItem['rightsStatus'] }) {
  const styles = {
    unverified: 'bg-amber-100 text-amber-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    expired: 'bg-[#ededf0] text-[#62626b]',
  }
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${styles[status]}`}
    >
      {rightsStatusLabels[status] ?? status}
    </span>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[#888891]">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold text-[#55555f]">{value}</dd>
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}
