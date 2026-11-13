import { useEffect, useState, type FormEvent } from 'react'
import {
  adminRetailImageMaxBytes,
  adminRetailImageTypes,
  removeAdminRetailProductImage,
  updateAdminRetailProductImage,
  uploadAdminRetailProductImage,
  type AdminRetailCatalogProductDetail,
  type AdminRetailProductImage,
} from '../../../api/admin-retail'
import {
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorNotice,
  Field,
  FormGrid,
  Panel,
  formatNumber,
  inputClass,
  useAdminMutation,
} from '../ui'
import { useCommandKey } from './shared'

/**
 * Product gallery: upload to the private Retail media bucket, edit alt text / rights /
 * order, and remove (soft, audited). The first image is the storefront primary image.
 */
export function RetailImageManager({
  product,
  canChange,
  onChanged,
}: {
  product: AdminRetailCatalogProductDetail
  canChange: boolean
  onChanged: () => void
}) {
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState<AdminRetailProductImage | null>(null)
  const [removing, setRemoving] = useState<AdminRetailProductImage | null>(null)
  const mutation = useAdminMutation()
  const command = useCommandKey()
  const images = product.images

  async function move(image: AdminRetailProductImage, position: number) {
    const result = await mutation.run(() =>
      updateAdminRetailProductImage(product.id, image.id, { position }, command.key),
    )
    command.rotate()
    if (result) onChanged()
  }

  async function remove() {
    if (!removing) return
    const result = await mutation.run(() =>
      removeAdminRetailProductImage(product.id, removing.id, command.key),
    )
    if (!result) return
    command.rotate()
    setRemoving(null)
    onChanged()
  }

  return (
    <Panel
      title="Hình ảnh sản phẩm"
      description="Ảnh đầu tiên là ảnh chính hiển thị trên cửa hàng. Ảnh được lưu riêng tư và chỉ phát qua liên kết có chữ ký."
      className="mb-5"
      actions={
        canChange ? (
          <button
            type="button"
            className="admin-button admin-button-primary admin-button-sm"
            disabled={images.length >= 20}
            onClick={() => {
              mutation.setError(null)
              setUploading(true)
            }}
          >
            + Tải ảnh lên
          </button>
        ) : undefined
      }
    >
      {!removing && <ErrorNotice error={mutation.error} />}
      {images.length ? (
        <ul className="mt-1 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.id}
              className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-white"
            >
              <div className="relative aspect-square bg-[#f4f6fa]">
                {image.url ? (
                  <img
                    src={image.url}
                    alt={image.altText}
                    className="size-full object-contain"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid size-full place-items-center text-xs text-[#8a90a0]">
                    Không xem trước được
                  </span>
                )}
                {image.isPrimary && (
                  <span className="absolute left-2 top-2 rounded-full bg-[#f58020] px-2.5 py-1 text-[11px] font-extrabold text-white">
                    Ảnh chính
                  </span>
                )}
              </div>
              <div className="space-y-1 p-3">
                <p className="line-clamp-2 text-sm font-bold text-[#1f2433]" title={image.altText}>
                  {image.altText}
                </p>
                <p className="text-[11px] text-[#6b7080]">
                  © {image.rightsOwner} · {formatNumber(Math.round(image.byteSize / 1024))} KB
                </p>
                {canChange && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {!image.isPrimary && (
                      <button
                        type="button"
                        className="admin-button admin-button-secondary admin-button-sm"
                        disabled={mutation.pending}
                        onClick={() => void move(image, 0)}
                      >
                        Đặt làm ảnh chính
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-button admin-button-secondary admin-button-sm"
                      aria-label="Di chuyển sang trái"
                      disabled={mutation.pending || index === 0}
                      onClick={() => void move(image, index - 1)}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="admin-button admin-button-secondary admin-button-sm"
                      aria-label="Di chuyển sang phải"
                      disabled={mutation.pending || index === images.length - 1}
                      onClick={() => void move(image, index + 1)}
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="admin-button admin-button-secondary admin-button-sm"
                      onClick={() => setEditing(image)}
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      className="admin-button admin-button-ghost-danger admin-button-sm"
                      onClick={() => {
                        mutation.setError(null)
                        command.rotate()
                        setRemoving(image)
                      }}
                    >
                      Gỡ ảnh
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Chưa có hình ảnh"
          body={
            canChange
              ? 'Tải ảnh JPEG, PNG, WebP hoặc AVIF (tối đa 5 MB) kèm mô tả và thông tin bản quyền.'
              : undefined
          }
        />
      )}

      <UploadDrawer
        open={uploading}
        productId={product.id}
        onClose={() => setUploading(false)}
        onSaved={onChanged}
      />
      <EditImageDrawer
        image={editing}
        productId={product.id}
        onClose={() => setEditing(null)}
        onSaved={onChanged}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title="Gỡ hình ảnh này?"
        body="Ảnh sẽ ngừng hiển thị. Bản ghi và nhật ký vẫn được lưu lại để đối chiếu; thao tác không thể hoàn tác."
        confirmLabel="Gỡ ảnh"
        tone="danger"
        pending={mutation.pending}
        error={mutation.error}
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </Panel>
  )
}

function UploadDrawer({
  open,
  productId,
  onClose,
  onSaved,
}: {
  open: boolean
  productId: string
  onClose: () => void
  onSaved: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [altText, setAltText] = useState('')
  const [rightsOwner, setRightsOwner] = useState('CineVerse')
  const [rightsReference, setRightsReference] = useState('')
  const [error, setError] = useState('')
  const mutation = useAdminMutation()
  const command = useCommandKey()

  useEffect(() => {
    if (!open) return
    setFile(null)
    setAltText('')
    setRightsReference('')
    setError('')
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return setError('Chọn một tệp ảnh.')
    if (!(adminRetailImageTypes as readonly string[]).includes(file.type))
      return setError('Chỉ chấp nhận JPEG, PNG, WebP hoặc AVIF.')
    if (file.size > adminRetailImageMaxBytes) return setError('Ảnh vượt quá 5 MB.')
    if (!altText.trim()) return setError('Nhập mô tả ảnh (alt text).')
    if (!rightsOwner.trim() || !rightsReference.trim())
      return setError('Nhập chủ sở hữu bản quyền và số tham chiếu (hợp đồng, giấy phép…).')
    setError('')
    const result = await mutation.run(() =>
      uploadAdminRetailProductImage(
        productId,
        file,
        {
          altText: altText.trim(),
          rightsOwner: rightsOwner.trim(),
          rightsReference: rightsReference.trim(),
        },
        command.key,
      ),
    )
    if (!result) return
    command.rotate()
    onSaved()
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Tải ảnh sản phẩm"
      description="Ảnh được lưu trong kho media riêng tư của CineTag. Mọi thao tác đều được ghi nhật ký."
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            form="retail-image-upload"
            className="admin-button admin-button-primary"
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Đang tải lên…' : 'Tải lên'}
          </button>
        </>
      }
    >
      <form id="retail-image-upload" className="space-y-4" onSubmit={submit} noValidate>
        <ErrorNotice error={mutation.error} />
        <Field
          label="Tệp ảnh"
          required
          error={error}
          hint="JPEG, PNG, WebP hoặc AVIF, tối đa 5 MB."
        >
          <input
            type="file"
            accept={adminRetailImageTypes.join(',')}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#e8f0fb] file:px-3 file:py-2 file:text-sm file:font-bold file:text-[#034ea2]"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </Field>
        {preview && (
          <div className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-[#f4f6fa]">
            <img src={preview} alt="Xem trước" className="mx-auto max-h-64 object-contain" />
          </div>
        )}
        <Field
          label="Mô tả ảnh (alt text)"
          required
          hint="Mô tả ngắn cho người dùng trình đọc màn hình."
        >
          <input
            className={inputClass}
            value={altText}
            maxLength={300}
            onChange={(event) => setAltText(event.target.value)}
          />
        </Field>
        <FormGrid>
          <Field label="Chủ sở hữu bản quyền" required>
            <input
              className={inputClass}
              value={rightsOwner}
              maxLength={160}
              onChange={(event) => setRightsOwner(event.target.value)}
            />
          </Field>
          <Field label="Tham chiếu bản quyền" required hint="Số hợp đồng, giấy phép hoặc nguồn.">
            <input
              className={inputClass}
              value={rightsReference}
              maxLength={500}
              onChange={(event) => setRightsReference(event.target.value)}
            />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}

function EditImageDrawer({
  image,
  productId,
  onClose,
  onSaved,
}: {
  image: AdminRetailProductImage | null
  productId: string
  onClose: () => void
  onSaved: () => void
}) {
  const [altText, setAltText] = useState('')
  const [rightsOwner, setRightsOwner] = useState('')
  const [rightsReference, setRightsReference] = useState('')
  const [error, setError] = useState('')
  const mutation = useAdminMutation()
  const command = useCommandKey()

  useEffect(() => {
    if (!image) return
    setAltText(image.altText)
    setRightsOwner(image.rightsOwner)
    setRightsReference(image.rightsReference)
    setError('')
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image?.id])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!image) return
    if (!altText.trim() || !rightsOwner.trim() || !rightsReference.trim()) {
      setError('Các trường đều bắt buộc.')
      return
    }
    setError('')
    const result = await mutation.run(() =>
      updateAdminRetailProductImage(
        productId,
        image.id,
        {
          altText: altText.trim(),
          rightsOwner: rightsOwner.trim(),
          rightsReference: rightsReference.trim(),
        },
        command.key,
      ),
    )
    if (!result) return
    command.rotate()
    onSaved()
    onClose()
  }

  return (
    <Drawer
      open={Boolean(image)}
      onClose={onClose}
      title="Chỉnh sửa thông tin ảnh"
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            form="retail-image-edit"
            className="admin-button admin-button-primary"
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </>
      }
    >
      {image && (
        <form id="retail-image-edit" className="space-y-4" onSubmit={submit} noValidate>
          <ErrorNotice error={mutation.error} />
          {image.url && (
            <div className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-[#f4f6fa]">
              <img
                src={image.url}
                alt={image.altText}
                className="mx-auto max-h-56 object-contain"
              />
            </div>
          )}
          <Field label="Mô tả ảnh (alt text)" required error={error}>
            <input
              className={inputClass}
              value={altText}
              maxLength={300}
              onChange={(event) => setAltText(event.target.value)}
            />
          </Field>
          <FormGrid>
            <Field label="Chủ sở hữu bản quyền" required>
              <input
                className={inputClass}
                value={rightsOwner}
                maxLength={160}
                onChange={(event) => setRightsOwner(event.target.value)}
              />
            </Field>
            <Field label="Tham chiếu bản quyền" required>
              <input
                className={inputClass}
                value={rightsReference}
                maxLength={500}
                onChange={(event) => setRightsReference(event.target.value)}
              />
            </Field>
          </FormGrid>
          <p className="text-xs text-[#6b7080]">
            Tệp ảnh không thể thay thế; hãy tải ảnh mới và gỡ ảnh cũ.
          </p>
        </form>
      )}
    </Drawer>
  )
}
