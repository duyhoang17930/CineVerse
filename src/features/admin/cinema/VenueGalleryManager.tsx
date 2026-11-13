import { useState, type FormEvent } from 'react'
import {
  reorderAdminCinemaGallery,
  updateAdminCinemaGalleryMedia,
  uploadAdminCinemaGalleryImage,
  type AdminCinemaGalleryImage,
  type AdminCinemaRightsStatus,
  type AdminCinemaVenueManage,
} from '../../../api/admin-cinema'
import {
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorNotice,
  Field,
  FormGrid,
  Notice,
  Panel,
  StatusBadge,
  fromLocalInputValue,
  inputClass,
  toLocalInputValue,
  useAdminMutation,
} from '../ui'
import { formatDateVi } from './shared'

const rightsLabels: Record<AdminCinemaRightsStatus, string> = {
  unverified: 'Chưa xác minh',
  approved: 'Đã duyệt bản quyền',
  rejected: 'Bị từ chối',
  expired: 'Hết hạn',
}
const rightsTone: Record<AdminCinemaRightsStatus, string> = {
  unverified: 'pending',
  approved: 'published',
  rejected: 'failed',
  expired: 'expired',
}
const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

export function VenueGalleryManager({
  venue,
  canManage,
  onChanged,
}: {
  venue: AdminCinemaVenueManage
  canManage: boolean
  onChanged: () => void
}) {
  const [gallery, setGallery] = useState(venue.gallery)
  const [syncedFrom, setSyncedFrom] = useState(venue)
  if (syncedFrom !== venue) {
    setSyncedFrom(venue)
    setGallery(venue.gallery)
  }
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState<AdminCinemaGalleryImage | null>(null)
  const [removing, setRemoving] = useState<AdminCinemaGalleryImage | null>(null)
  const order = useAdminMutation()
  const editable = canManage && venue.status !== 'archived'

  const apply = (data: AdminCinemaVenueManage) => {
    setGallery(data.gallery)
    onChanged()
  }

  async function move(index: number, delta: number) {
    const next = [...gallery]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item!)
    const result = await order.run(() => reorderAdminCinemaGallery(venue.id, next.map((image) => image.assetId)))
    if (result) apply(result.data)
  }

  return (
    <Panel
      title="Thư viện ảnh rạp"
      description="Ảnh chỉ hiển thị trên trang công khai khi bản quyền đã được duyệt và còn trong thời hạn sử dụng."
      actions={
        editable ? (
          <button type="button" className="admin-button admin-button-primary admin-button-sm" onClick={() => setUploading(true)}>
            + Tải ảnh lên
          </button>
        ) : null
      }
    >
      {venue.status === 'published' && editable && (
        <div className="mb-4">
          <Notice tone="info">Rạp đã xuất bản: mọi thay đổi thư viện ảnh được áp dụng ngay và ghi vào lịch sử thay đổi.</Notice>
        </div>
      )}
      {venue.status === 'archived' && (
        <div className="mb-4"><Notice tone="warning">Rạp đã lưu trữ nên thư viện ảnh không thể thay đổi.</Notice></div>
      )}
      <ErrorNotice error={order.error} />
      {gallery.length === 0 ? (
        <EmptyState title="Chưa có ảnh" body="Tải ảnh JPEG, PNG, WebP hoặc AVIF (tối đa 10 MB) kèm mô tả và thông tin bản quyền." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {gallery.map((image, index) => (
            <li key={image.assetId} className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-white">
              <div className="aspect-[16/10] bg-[#f4f6fa]">
                {image.previewUrl ? (
                  <img src={image.previewUrl} alt={image.altText} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="grid h-full place-items-center text-xs text-[#8a90a0]">Không có bản xem trước</div>
                )}
              </div>
              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#8a90a0]">#{index + 1}</span>
                  <StatusBadge status={rightsTone[image.rightsStatus]} label={rightsLabels[image.rightsStatus]} />
                </div>
                <p className="line-clamp-2 text-xs font-semibold text-[#1f2433]">{image.altText}</p>
                <p className="text-[11px] text-[#8a90a0]">
                  {image.rightsOwner ? `Bản quyền: ${image.rightsOwner}` : 'Chưa ghi chủ sở hữu bản quyền'}
                  {image.rightsEnd ? ` · đến ${formatDateVi(image.rightsEnd)}` : ''}
                </p>
                {editable && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button type="button" className="admin-button admin-button-secondary admin-button-sm" disabled={index === 0 || order.pending} aria-label="Đưa lên trước" onClick={() => void move(index, -1)}>↑</button>
                    <button type="button" className="admin-button admin-button-secondary admin-button-sm" disabled={index === gallery.length - 1 || order.pending} aria-label="Đưa xuống sau" onClick={() => void move(index, 1)}>↓</button>
                    <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setEditing(image)}>Sửa</button>
                    <button type="button" className="admin-button admin-button-ghost-danger admin-button-sm" onClick={() => { order.setError(null); setRemoving(image) }}>Gỡ</button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {uploading && (
        <UploadDrawer
          venueId={venue.id}
          onClose={() => setUploading(false)}
          onSaved={(data) => {
            setUploading(false)
            apply(data)
          }}
        />
      )}
      {editing && (
        <MediaDrawer
          venueId={venue.id}
          image={editing}
          onClose={() => setEditing(null)}
          onSaved={(data) => {
            setEditing(null)
            apply(data)
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Gỡ ảnh khỏi thư viện?"
        body="Ảnh sẽ không còn hiển thị cho rạp này. Tệp và hồ sơ bản quyền vẫn được lưu giữ để phục vụ kiểm tra."
        confirmLabel="Gỡ ảnh"
        tone="danger"
        pending={order.pending}
        error={order.error}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return
          const remaining = gallery.filter((image) => image.assetId !== removing.assetId).map((image) => image.assetId)
          void order.run(() => reorderAdminCinemaGallery(venue.id, remaining)).then((result) => {
            if (result) {
              setRemoving(null)
              apply(result.data)
            }
          })
        }}
      />
    </Panel>
  )
}

function UploadDrawer({
  venueId,
  onClose,
  onSaved,
}: {
  venueId: string
  onClose: () => void
  onSaved: (data: AdminCinemaVenueManage) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [altText, setAltText] = useState('')
  const [rightsOwner, setRightsOwner] = useState('')
  const [licenseReference, setLicenseReference] = useState('')
  const mutation = useAdminMutation()

  function choose(next: File | null) {
    if (preview) URL.revokeObjectURL(preview)
    if (next && (!acceptedTypes.includes(next.type) || next.size > 10 * 1024 * 1024)) {
      mutation.setError('Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc AVIF, tối đa 10 MB.')
      setFile(null)
      setPreview(null)
      return
    }
    mutation.setError(null)
    setFile(next)
    setPreview(next ? URL.createObjectURL(next) : null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) {
      mutation.setError('Hãy chọn một tệp ảnh.')
      return
    }
    const result = await mutation.run(() =>
      uploadAdminCinemaGalleryImage(venueId, file, {
        altText: altText.trim(),
        rightsOwner: rightsOwner.trim() || null,
        licenseReference: licenseReference.trim() || null,
      }),
    )
    if (result) onSaved(result.data)
  }

  return (
    <Drawer
      open
      title="Tải ảnh rạp lên"
      description="Ảnh mới có trạng thái bản quyền “Chưa xác minh” và chưa hiển thị công khai cho đến khi được duyệt."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="gallery-upload-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang tải lên…' : 'Tải lên'}
          </button>
        </>
      }
    >
      <form id="gallery-upload-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        <ErrorNotice error={mutation.error} />
        <Field label="Tệp ảnh" hint="JPEG, PNG, WebP hoặc AVIF, tối đa 10 MB" required>
          <input type="file" accept={acceptedTypes.join(',')} className="block w-full text-sm" onChange={(event) => choose(event.target.files?.[0] ?? null)} />
        </Field>
        {preview && <img src={preview} alt="Xem trước" className="max-h-56 w-full rounded-lg object-cover" />}
        <Field label="Mô tả ảnh (alt text)" hint="Mô tả ngắn cho người dùng trình đọc màn hình" required>
          <input className={inputClass} required maxLength={300} value={altText} onChange={(event) => setAltText(event.target.value)} />
        </Field>
        <FormGrid>
          <Field label="Chủ sở hữu bản quyền">
            <input className={inputClass} maxLength={200} value={rightsOwner} onChange={(event) => setRightsOwner(event.target.value)} />
          </Field>
          <Field label="Mã giấy phép / tham chiếu">
            <input className={inputClass} maxLength={300} value={licenseReference} onChange={(event) => setLicenseReference(event.target.value)} />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}

function MediaDrawer({
  venueId,
  image,
  onClose,
  onSaved,
}: {
  venueId: string
  image: AdminCinemaGalleryImage
  onClose: () => void
  onSaved: (data: AdminCinemaVenueManage) => void
}) {
  const [altText, setAltText] = useState(image.altText)
  const [rightsStatus, setRightsStatus] = useState<AdminCinemaRightsStatus>(image.rightsStatus)
  const [rightsOwner, setRightsOwner] = useState(image.rightsOwner ?? '')
  const [licenseReference, setLicenseReference] = useState(image.licenseReference ?? '')
  const [rightsStart, setRightsStart] = useState(toLocalInputValue(image.rightsStart))
  const [rightsEnd, setRightsEnd] = useState(toLocalInputValue(image.rightsEnd))
  const mutation = useAdminMutation()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (rightsStatus === 'approved' && (!rightsOwner.trim() || !licenseReference.trim())) {
      mutation.setError('Để duyệt bản quyền cần nhập chủ sở hữu và mã giấy phép.')
      return
    }
    const result = await mutation.run(() =>
      updateAdminCinemaGalleryMedia(image.assetId, {
        venueId,
        altText: altText.trim(),
        rightsStatus,
        rightsOwner: rightsOwner.trim() || null,
        licenseReference: licenseReference.trim() || null,
        rightsStart: fromLocalInputValue(rightsStart),
        rightsEnd: fromLocalInputValue(rightsEnd),
      }),
    )
    if (result) onSaved(result.data)
  }

  return (
    <Drawer
      open
      title="Sửa thông tin ảnh"
      description={`Tải lên ngày ${formatDateVi(image.createdAt)} · ${image.mediaType}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="gallery-media-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="gallery-media-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        {image.previewUrl && <img src={image.previewUrl} alt={image.altText} className="max-h-56 w-full rounded-lg object-cover" />}
        <ErrorNotice error={mutation.error} />
        <Field label="Mô tả ảnh (alt text)" required>
          <input className={inputClass} required maxLength={300} value={altText} onChange={(event) => setAltText(event.target.value)} />
        </Field>
        <FormGrid>
          <Field label="Trạng thái bản quyền" required>
            <select className={inputClass} value={rightsStatus} onChange={(event) => setRightsStatus(event.target.value as AdminCinemaRightsStatus)}>
              {(Object.keys(rightsLabels) as AdminCinemaRightsStatus[]).map((status) => (
                <option key={status} value={status}>{rightsLabels[status]}</option>
              ))}
            </select>
          </Field>
          <Field label="Chủ sở hữu bản quyền" required={rightsStatus === 'approved'}>
            <input className={inputClass} maxLength={200} value={rightsOwner} onChange={(event) => setRightsOwner(event.target.value)} />
          </Field>
          <Field label="Mã giấy phép / tham chiếu" required={rightsStatus === 'approved'}>
            <input className={inputClass} maxLength={300} value={licenseReference} onChange={(event) => setLicenseReference(event.target.value)} />
          </Field>
          <span />
          <Field label="Hiệu lực từ">
            <input type="datetime-local" className={inputClass} value={rightsStart} onChange={(event) => setRightsStart(event.target.value)} />
          </Field>
          <Field label="Hiệu lực đến">
            <input type="datetime-local" className={inputClass} value={rightsEnd} onChange={(event) => setRightsEnd(event.target.value)} />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}
