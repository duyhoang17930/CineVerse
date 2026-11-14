import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { AdminPermission } from '../../../api/admin'
import {
  createAdminSourceMedia,
  deleteAdminSourceMedia,
  extractYoutubeId,
  listAdminSourceMedia,
  listAdminSourceMediaAudit,
  normalizeYoutubeUrl,
  sourceMediaUploadMaxBytes,
  sourceMediaUploadTypes,
  updateAdminSourceMedia,
  uploadAdminSourceMedia,
  youtubeEmbed,
  youtubeThumbnail,
  type AdminSourceMediaAuditEvent,
  type AdminSourceMediaItem,
  type AdminSourceMediaKind,
  type AdminSourceMediaOwner,
  type AdminSourceMediaRightsStatus,
} from '../../../api/admin-catalog-media'
import { createIdempotencyKey } from '../../../api/public-api'
import {
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorNotice,
  Field,
  LoadingRows,
  Mono,
  Notice,
  Panel,
  StatusBadge,
  formatDateTime,
  inputClass,
  useAdminMutation,
  useAdminResource,
} from '../ui'

export const sourceMediaKindLabels: Record<AdminSourceMediaKind, string> = {
  poster: 'Poster',
  landscape: 'Ảnh ngang (banner)',
  cover: 'Ảnh bìa',
  trailer: 'Trailer (YouTube)',
  still: 'Ảnh thư viện',
}

const rightsLabels: Record<AdminSourceMediaRightsStatus, string> = {
  reference_only: 'Chỉ tham chiếu',
  licensed: 'Đã cấp phép',
  rejected: 'Bị từ chối (ẩn)',
}
const rightsTone: Record<AdminSourceMediaRightsStatus, string> = {
  reference_only: 'new',
  licensed: 'approved',
  rejected: 'cancelled',
}

const actionLabels: Record<AdminSourceMediaAuditEvent['action'], string> = {
  created: 'Thêm mới',
  updated: 'Cập nhật',
  deleted: 'Xóa',
}

const slotKinds: Record<AdminSourceMediaOwner, AdminSourceMediaKind[]> = {
  movies: ['poster', 'landscape', 'trailer'],
  content: ['cover', 'landscape'],
}

type EditorState =
  { mode: 'create'; kind: AdminSourceMediaKind } | { mode: 'edit'; item: AdminSourceMediaItem }

/**
 * Staff manager for the public source media of one movie or editorial record: posters,
 * landscape banners, covers, YouTube trailers, and an ordered still gallery.
 */
export function SourceMediaManager({
  owner,
  recordId,
  permissions,
}: {
  owner: AdminSourceMediaOwner
  recordId: string
  permissions: AdminPermission[]
}) {
  const canView = permissions.includes('catalog.content.read')
  const canManage = permissions.includes('catalog.media.upload')
  const [reloadKey, setReloadKey] = useState(0)
  const media = useAdminResource(
    () => listAdminSourceMedia(owner, recordId).then((result) => result.data),
    [owner, recordId, reloadKey],
    'Không thể tải hình ảnh và video.',
  )
  const history = useAdminResource(
    () => listAdminSourceMediaAudit(owner, recordId).then((result) => result.data),
    [owner, recordId, reloadKey],
    'Không thể tải lịch sử media.',
  )
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [deleting, setDeleting] = useState<AdminSourceMediaItem | null>(null)
  const [preview, setPreview] = useState<AdminSourceMediaItem | null>(null)
  const [notice, setNotice] = useState('')
  const removal = useAdminMutation()
  const reorder = useAdminMutation()

  const items = useMemo(() => media.data?.items ?? [], [media.data])
  const live = media.data?.record.live ?? false
  const kinds = useMemo(() => {
    const list = [...slotKinds[owner]]
    for (const item of items) {
      if (item.kind !== 'still' && !list.includes(item.kind)) list.push(item.kind)
    }
    return list
  }, [items, owner])
  const stills = items.filter((item) => item.kind === 'still')

  if (!canView) return null

  function refresh(message?: string) {
    setNotice(message ?? '')
    setReloadKey((key) => key + 1)
  }

  async function confirmDelete() {
    if (!deleting) return
    const target = deleting
    const done = await removal.run(() =>
      deleteAdminSourceMedia(target.id, { expectedUpdatedAt: target.updatedAt }),
    )
    if (done) {
      setDeleting(null)
      refresh(`Đã xóa ${sourceMediaKindLabels[target.kind].toLowerCase()}.`)
    }
  }

  async function move(item: AdminSourceMediaItem, direction: -1 | 1) {
    const index = stills.findIndex((still) => still.id === item.id)
    const neighbour = stills[index + direction]
    if (!neighbour) return
    const done = await reorder.run(() =>
      updateAdminSourceMedia(item.id, {
        expectedUpdatedAt: item.updatedAt,
        position: neighbour.position,
      }),
    )
    if (done) refresh('Đã đổi thứ tự ảnh thư viện.')
  }

  return (
    <Panel
      title="Hình ảnh & video"
      description="Poster, ảnh ngang, ảnh bìa, trailer và thư viện ảnh hiển thị trên trang công khai."
      actions={
        <button
          type="button"
          className="admin-button admin-button-secondary admin-button-sm"
          onClick={() => refresh()}
        >
          Tải lại
        </button>
      }
    >
      <div className="space-y-5">
        {live && (
          <Notice tone="warning">
            Hồ sơ này đang được xuất bản. Mọi thay đổi media sẽ hiển thị ngay trên trang công khai.
          </Notice>
        )}
        {notice && <Notice tone="success">{notice}</Notice>}
        <ErrorNotice error={media.error} />
        <ErrorNotice error={reorder.error} />
        {media.loading && !media.data ? (
          <LoadingRows rows={3} />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {kinds.map((kind) => {
                const item = items.find((entry) => entry.kind === kind)
                return (
                  <MediaCard
                    key={kind}
                    kind={kind}
                    item={item}
                    canManage={canManage}
                    onAdd={() => setEditor({ mode: 'create', kind })}
                    onEdit={(target) => setEditor({ mode: 'edit', item: target })}
                    onDelete={setDeleting}
                    onPreview={setPreview}
                  />
                )
              })}
            </div>

            <section aria-labelledby={`stills-${recordId}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 id={`stills-${recordId}`} className="text-sm font-extrabold text-[#1f2433]">
                  Thư viện ảnh ({stills.length})
                </h3>
                {canManage && (
                  <button
                    type="button"
                    className="admin-button admin-button-secondary admin-button-sm"
                    onClick={() => setEditor({ mode: 'create', kind: 'still' })}
                  >
                    Thêm ảnh thư viện
                  </button>
                )}
              </div>
              {stills.length === 0 ? (
                <EmptyState
                  title="Chưa có ảnh thư viện"
                  body="Ảnh thư viện hiển thị thành dải ảnh trên trang chi tiết công khai."
                />
              ) : (
                <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {stills.map((still, index) => (
                    <li
                      key={still.id}
                      className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-white"
                    >
                      <a href={still.displayUrl} target="_blank" rel="noreferrer">
                        <img
                          src={still.displayUrl}
                          alt={`Ảnh thư viện ${index + 1}`}
                          loading="lazy"
                          className={`aspect-video w-full bg-[#f1f3f7] object-cover ${still.rightsStatus === 'rejected' ? 'opacity-40 grayscale' : ''}`}
                        />
                      </a>
                      <div className="space-y-1.5 p-2.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#3b4152]">#{index + 1}</span>
                          <RightsBadge status={still.rightsStatus} />
                        </div>
                        <p className="truncate text-[#6b7080]" title={still.sourceOwner}>
                          {still.sourceOwner}
                        </p>
                        {canManage && (
                          <div className="flex flex-wrap gap-1">
                            <button
                              type="button"
                              className="admin-button admin-button-secondary admin-button-sm"
                              aria-label="Chuyển ảnh lên trước"
                              disabled={index === 0 || reorder.pending}
                              onClick={() => void move(still, -1)}
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              className="admin-button admin-button-secondary admin-button-sm"
                              aria-label="Chuyển ảnh ra sau"
                              disabled={index === stills.length - 1 || reorder.pending}
                              onClick={() => void move(still, 1)}
                            >
                              →
                            </button>
                            <button
                              type="button"
                              className="admin-button admin-button-secondary admin-button-sm"
                              onClick={() => setEditor({ mode: 'edit', item: still })}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="admin-button admin-button-ghost-danger admin-button-sm"
                              onClick={() => setDeleting(still)}
                            >
                              Xóa
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        )}

        <MediaHistory
          history={history.data ?? []}
          loading={history.loading}
          error={history.error}
        />
      </div>

      {editor && (
        <MediaEditor
          key={editor.mode === 'edit' ? editor.item.id : `new-${editor.kind}`}
          owner={owner}
          recordId={recordId}
          state={editor}
          live={live}
          uploadsEnabled={media.data?.uploadsEnabled ?? false}
          onClose={() => setEditor(null)}
          onSaved={(message) => {
            setEditor(null)
            refresh(message)
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Xóa media này?"
        body={
          deleting && (
            <>
              {sourceMediaKindLabels[deleting.kind]} sẽ bị gỡ khỏi hồ sơ
              {live ? ' và biến mất ngay khỏi trang công khai' : ''}. Thao tác được ghi vào lịch sử
              kiểm toán.
            </>
          )
        }
        confirmLabel="Xóa media"
        tone="danger"
        pending={removal.pending}
        error={removal.error}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          setDeleting(null)
          removal.setError(null)
        }}
      />

      <Drawer
        open={preview !== null}
        title={preview ? sourceMediaKindLabels[preview.kind] : ''}
        onClose={() => setPreview(null)}
        width="max-w-3xl"
      >
        {preview?.youtubeId && (
          <iframe
            title="Xem trước trailer"
            src={youtubeEmbed(preview.youtubeId)}
            className="aspect-video w-full rounded-lg"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        )}
      </Drawer>
    </Panel>
  )
}

function RightsBadge({ status }: { status: AdminSourceMediaRightsStatus }) {
  return <StatusBadge status={rightsTone[status]} label={rightsLabels[status]} />
}

function MediaCard({
  kind,
  item,
  canManage,
  onAdd,
  onEdit,
  onDelete,
  onPreview,
}: {
  kind: AdminSourceMediaKind
  item: AdminSourceMediaItem | undefined
  canManage: boolean
  onAdd: () => void
  onEdit: (item: AdminSourceMediaItem) => void
  onDelete: (item: AdminSourceMediaItem) => void
  onPreview: (item: AdminSourceMediaItem) => void
}) {
  const aspect = kind === 'poster' ? 'aspect-[2/3] max-h-72' : 'aspect-video'
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-[#e3e7ef] bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[#eef1f6] px-3 py-2">
        <h3 className="text-xs font-extrabold text-[#1f2433]">{sourceMediaKindLabels[kind]}</h3>
        {item && <RightsBadge status={item.rightsStatus} />}
      </div>
      {item ? (
        <>
          <div className="grid place-items-center bg-[#f1f3f7]">
            {kind === 'trailer' ? (
              <button
                type="button"
                className="relative block w-full"
                onClick={() => onPreview(item)}
                aria-label="Xem trước trailer"
                disabled={!item.youtubeId}
              >
                {item.thumbnailUrl && (
                  <img
                    src={item.thumbnailUrl}
                    alt="Ảnh xem trước trailer"
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                )}
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-12 place-items-center rounded-full bg-black/60 text-xl text-white">
                    ▶
                  </span>
                </span>
              </button>
            ) : (
              <a href={item.displayUrl} target="_blank" rel="noreferrer" className="block w-full">
                <img
                  src={item.displayUrl}
                  alt={sourceMediaKindLabels[kind]}
                  loading="lazy"
                  className={`mx-auto w-full object-contain ${aspect} ${item.rightsStatus === 'rejected' ? 'opacity-40 grayscale' : ''}`}
                />
              </a>
            )}
          </div>
          <dl className="space-y-1.5 px-3 py-3 text-[11px] leading-5">
            <UrlRow label="URL nguồn" value={item.sourceUrl} />
            {kind !== 'trailer' && <UrlRow label="Cloudinary" value={item.cloudinaryUrl} />}
            <UrlRow label="Trang nguồn" value={item.sourcePageUrl} />
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 font-bold text-[#6b7080]">Chủ sở hữu</dt>
              <dd className="min-w-0 truncate text-[#3b4152]">{item.sourceOwner}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 font-bold text-[#6b7080]">Cập nhật</dt>
              <dd className="text-[#3b4152]">{formatDateTime(item.updatedAt)}</dd>
            </div>
          </dl>
          {canManage && (
            <div className="mt-auto flex gap-2 border-t border-[#eef1f6] px-3 py-2.5">
              <button
                type="button"
                className="admin-button admin-button-secondary admin-button-sm"
                onClick={() => onEdit(item)}
              >
                Thay thế / sửa
              </button>
              <button
                type="button"
                className="admin-button admin-button-ghost-danger admin-button-sm"
                onClick={() => onDelete(item)}
              >
                Xóa
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center">
          <p className="text-xs text-[#6b7080]">
            Chưa có {sourceMediaKindLabels[kind].toLowerCase()}.
          </p>
          {canManage && (
            <button
              type="button"
              className="admin-button admin-button-primary admin-button-sm"
              onClick={onAdd}
            >
              Thêm {kind === 'trailer' ? 'trailer' : 'ảnh'}
            </button>
          )}
        </div>
      )}
    </article>
  )
}

function UrlRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 font-bold text-[#6b7080]">{label}</dt>
      <dd className="min-w-0 truncate">
        {value ? (
          <a
            href={value}
            target="_blank"
            rel="noreferrer"
            className="text-[#034ea2] hover:underline"
            title={value}
          >
            {value}
          </a>
        ) : (
          <span className="text-[#9aa1b1]">Chưa có</span>
        )}
      </dd>
    </div>
  )
}

function MediaEditor({
  owner,
  recordId,
  state,
  live,
  uploadsEnabled,
  onClose,
  onSaved,
}: {
  owner: AdminSourceMediaOwner
  recordId: string
  state: EditorState
  live: boolean
  uploadsEnabled: boolean
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const existing = state.mode === 'edit' ? state.item : null
  const kind = state.mode === 'edit' ? state.item.kind : state.kind
  const isTrailer = kind === 'trailer'
  const [source, setSource] = useState<'url' | 'file'>('url')
  const [url, setUrl] = useState(existing?.sourceUrl ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState('')
  const [sourceOwner, setSourceOwner] = useState(existing?.sourceOwner ?? '')
  const [sourcePageUrl, setSourcePageUrl] = useState(existing?.sourcePageUrl ?? '')
  const [rightsStatus, setRightsStatus] = useState<AdminSourceMediaRightsStatus>(
    existing?.rightsStatus ?? 'reference_only',
  )
  const [localError, setLocalError] = useState('')
  const [confirming, setConfirming] = useState(false)
  // One key per editor session so retries of the same submission are replay-safe.
  const [idempotencyKey] = useState(() => createIdempotencyKey())
  const mutation = useAdminMutation()

  useEffect(() => {
    if (!file) {
      setFilePreview('')
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setFilePreview(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  const youtubeId = isTrailer ? extractYoutubeId(url) : null
  const urlChanged = existing ? url.trim() !== existing.sourceUrl : true
  const previewUrl =
    source === 'file'
      ? filePreview
      : isTrailer
        ? youtubeId
          ? youtubeThumbnail(youtubeId)
          : ''
        : /^https:\/\//.test(url.trim())
          ? url.trim()
          : ''

  function validate(): string {
    if (!sourceOwner.trim()) return 'Hãy nhập chủ sở hữu hoặc nguồn của media.'
    if (sourcePageUrl.trim() && !/^https:\/\//.test(sourcePageUrl.trim())) {
      return 'Trang nguồn phải bắt đầu bằng https://.'
    }
    if (source === 'file') {
      if (!file) return 'Hãy chọn một tệp ảnh.'
      if (!sourceMediaUploadTypes.includes(file.type))
        return 'Chỉ hỗ trợ JPEG, PNG, WebP hoặc AVIF.'
      if (file.size > sourceMediaUploadMaxBytes) return 'Tệp ảnh vượt quá giới hạn 15 MB.'
      return ''
    }
    if (isTrailer) {
      if (!normalizeYoutubeUrl(url)) {
        return 'Hãy nhập liên kết YouTube hợp lệ (youtube.com/watch?v=, youtu.be/, shorts hoặc embed).'
      }
      return ''
    }
    if (!/^https:\/\/[^\s]+$/.test(url.trim())) return 'URL ảnh phải bắt đầu bằng https://.'
    return ''
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const problem = validate()
    setLocalError(problem)
    if (problem) return
    if (
      existing &&
      source === 'url' &&
      (isTrailer ? normalizeYoutubeUrl(url) : url.trim()) === existing.sourceUrl &&
      sourceOwner.trim() === existing.sourceOwner &&
      rightsStatus === existing.rightsStatus &&
      (sourcePageUrl.trim() || null) === existing.sourcePageUrl
    ) {
      setLocalError('Chưa có thay đổi nào để lưu.')
      return
    }
    if (existing && live) {
      setConfirming(true)
      return
    }
    void save()
  }

  async function save() {
    const owned = sourceOwner.trim()
    const page = sourcePageUrl.trim() || null
    const result = await mutation.run(async () => {
      if (source === 'file' && file && kind !== 'trailer') {
        return uploadAdminSourceMedia(owner, recordId, file, {
          kind,
          sourceOwner: owned,
          rightsStatus,
          idempotencyKey,
          ...(existing ? { replaceId: existing.id, expectedUpdatedAt: existing.updatedAt } : {}),
        })
      }
      const finalUrl = isTrailer ? (normalizeYoutubeUrl(url) ?? url.trim()) : url.trim()
      if (existing) {
        return updateAdminSourceMedia(
          existing.id,
          {
            expectedUpdatedAt: existing.updatedAt,
            ...(finalUrl !== existing.sourceUrl ? { url: finalUrl } : {}),
            ...(owned !== existing.sourceOwner ? { sourceOwner: owned } : {}),
            ...(rightsStatus !== existing.rightsStatus ? { rightsStatus } : {}),
            ...(page !== existing.sourcePageUrl ? { sourcePageUrl: page } : {}),
          },
          idempotencyKey,
        )
      }
      return createAdminSourceMedia(
        owner,
        recordId,
        { kind, url: finalUrl, sourceOwner: owned, rightsStatus, sourcePageUrl: page },
        idempotencyKey,
      )
    })
    setConfirming(false)
    if (result) {
      onSaved(
        existing
          ? `Đã cập nhật ${sourceMediaKindLabels[kind].toLowerCase()}.`
          : `Đã thêm ${sourceMediaKindLabels[kind].toLowerCase()}.`,
      )
    }
  }

  const formId = `source-media-form-${existing?.id ?? kind}`
  return (
    <>
      <Drawer
        open
        title={`${existing ? 'Thay thế / sửa' : 'Thêm'} ${sourceMediaKindLabels[kind].toLowerCase()}`}
        description={
          live
            ? 'Hồ sơ đang xuất bản — thay đổi áp dụng ngay trên trang công khai.'
            : 'Thay đổi sẽ hiển thị công khai khi hồ sơ được xuất bản.'
        }
        onClose={onClose}
        footer={
          <>
            <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              form={formId}
              className="admin-button admin-button-primary"
              disabled={mutation.pending}
            >
              {mutation.pending ? 'Đang lưu…' : existing ? 'Lưu thay đổi' : 'Thêm media'}
            </button>
          </>
        }
      >
        <form id={formId} className="space-y-4" onSubmit={submit} noValidate>
          {!isTrailer && (
            <fieldset>
              <legend className="text-xs font-bold text-[#3b4152]">Nguồn ảnh</legend>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="media-source"
                    checked={source === 'url'}
                    onChange={() => setSource('url')}
                  />
                  Dùng URL
                </label>
                <label
                  className={`inline-flex items-center gap-2 ${uploadsEnabled ? '' : 'opacity-50'}`}
                >
                  <input
                    type="radio"
                    name="media-source"
                    checked={source === 'file'}
                    disabled={!uploadsEnabled}
                    onChange={() => setSource('file')}
                  />
                  Tải tệp lên
                </label>
              </div>
              {!uploadsEnabled && (
                <p className="mt-1 text-[11px] text-[#8a90a0]">
                  Tải tệp cần cấu hình Cloudinary cho dịch vụ danh mục.
                </p>
              )}
            </fieldset>
          )}

          {source === 'url' || isTrailer ? (
            <Field
              label={isTrailer ? 'Liên kết YouTube' : 'URL ảnh (https)'}
              required
              hint={
                isTrailer
                  ? youtubeId
                    ? `Sẽ lưu thành https://www.youtube.com/watch?v=${youtubeId}`
                    : 'Hỗ trợ youtube.com/watch?v=, youtu.be/, youtube.com/shorts/ và /embed/.'
                  : existing && urlChanged && existing.cloudinaryUrl
                    ? 'Đổi URL sẽ bỏ bản sao Cloudinary hiện tại; trang công khai dùng URL mới.'
                    : 'Ảnh được hiển thị trực tiếp từ URL này.'
              }
            >
              <input
                className={inputClass}
                type="url"
                inputMode="url"
                maxLength={2048}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder={isTrailer ? 'https://www.youtube.com/watch?v=…' : 'https://…'}
              />
            </Field>
          ) : (
            <Field
              label="Tệp ảnh"
              required
              hint="JPEG, PNG, WebP hoặc AVIF, tối đa 15 MB. Ảnh được lưu trên Cloudinary."
            >
              <input
                className="block w-full text-sm"
                type="file"
                accept={sourceMediaUploadTypes.join(',')}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </Field>
          )}

          {previewUrl && (
            <figure className="overflow-hidden rounded-xl border border-[#e3e7ef] bg-[#f1f3f7]">
              <img
                src={previewUrl}
                alt="Xem trước"
                className={`mx-auto max-h-64 w-full object-contain`}
              />
              <figcaption className="px-3 py-1.5 text-[11px] text-[#6b7080]">Xem trước</figcaption>
            </figure>
          )}

          <Field
            label="Chủ sở hữu / nguồn"
            required
            hint="Ví dụ: CineVerse Cinema, hãng phát hành, CineVerse."
          >
            <input
              className={inputClass}
              maxLength={160}
              value={sourceOwner}
              onChange={(event) => setSourceOwner(event.target.value)}
            />
          </Field>
          <Field
            label="Quyền sử dụng"
            hint="Mặc định là “Chỉ tham chiếu”. Chỉ chọn “Đã cấp phép” khi đã có giấy phép sử dụng — thêm được ảnh từ một URL không có nghĩa là đã được cấp phép. “Bị từ chối” sẽ ẩn media khỏi trang công khai nhưng vẫn giữ bản ghi."
          >
            <select
              className={inputClass}
              value={rightsStatus}
              onChange={(event) =>
                setRightsStatus(event.target.value as AdminSourceMediaRightsStatus)
              }
            >
              {(Object.keys(rightsLabels) as AdminSourceMediaRightsStatus[]).map((status) => (
                <option key={status} value={status}>
                  {rightsLabels[status]}
                </option>
              ))}
            </select>
          </Field>
          {source === 'url' && (
            <Field
              label="Trang nguồn (không bắt buộc)"
              hint="Trang gốc chứa media, dùng để ghi nguồn."
            >
              <input
                className={inputClass}
                type="url"
                maxLength={2048}
                value={sourcePageUrl}
                onChange={(event) => setSourcePageUrl(event.target.value)}
                placeholder="https://…"
              />
            </Field>
          )}
          {localError && <Notice tone="error">{localError}</Notice>}
          {!confirming && <ErrorNotice error={mutation.error} />}
        </form>
      </Drawer>
      <ConfirmDialog
        open={confirming}
        title="Áp dụng thay đổi lên trang công khai?"
        body="Hồ sơ này đang được xuất bản. Media mới sẽ thay thế media hiện tại ngay lập tức cho mọi khách truy cập."
        confirmLabel="Áp dụng ngay"
        pending={mutation.pending}
        error={mutation.error}
        onConfirm={() => void save()}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}

function MediaHistory({
  history,
  loading,
  error,
}: {
  history: AdminSourceMediaAuditEvent[]
  loading: boolean
  error: string
}) {
  return (
    <section>
      <h3 className="mb-3 text-sm font-extrabold text-[#1f2433]">Lịch sử thay đổi media</h3>
      <ErrorNotice error={error} />
      {loading && history.length === 0 ? (
        <LoadingRows rows={2} />
      ) : history.length === 0 ? (
        <p className="text-xs text-[#6b7080]">Chưa có thay đổi nào được ghi nhận.</p>
      ) : (
        <ol className="divide-y divide-[#eef1f6] rounded-xl border border-[#e3e7ef]">
          {history.map((event) => (
            <li key={event.id} className="space-y-1 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-[#1f2433]">{actionLabels[event.action]}</span>
                <span className="text-[#3b4152]">{sourceMediaKindLabels[event.kind]}</span>
                <span className="text-[#6b7080]">· {formatDateTime(event.occurredAt)}</span>
              </div>
              <ChangeSummary event={event} />
              <p className="text-[11px] text-[#8a90a0]">
                Người thực hiện:{' '}
                {event.actorId ? <Mono>{event.actorId.slice(0, 8)}</Mono> : 'Hệ thống'}
                {event.permission && (
                  <>
                    {' '}
                    · Quyền: <Mono>{event.permission}</Mono>
                  </>
                )}
                {event.requestId && (
                  <>
                    {' '}
                    · Mã yêu cầu: <Mono>{event.requestId.slice(0, 8)}</Mono>
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function ChangeSummary({ event }: { event: AdminSourceMediaAuditEvent }) {
  const before = event.before ?? {}
  const after = event.after ?? {}
  const lines: string[] = []
  if (event.action === 'created' && after.sourceUrl) lines.push(`URL: ${after.sourceUrl}`)
  if (event.action === 'deleted' && before.sourceUrl) lines.push(`URL: ${before.sourceUrl}`)
  if (event.action === 'updated') {
    if (before.sourceUrl !== after.sourceUrl)
      lines.push(`URL: ${before.sourceUrl ?? '—'} → ${after.sourceUrl ?? '—'}`)
    if (before.cloudinaryUrl !== after.cloudinaryUrl && before.sourceUrl === after.sourceUrl) {
      lines.push('Bản sao Cloudinary đã thay đổi')
    }
    if (before.rightsStatus !== after.rightsStatus && before.rightsStatus && after.rightsStatus) {
      lines.push(
        `Quyền: ${rightsLabels[before.rightsStatus]} → ${rightsLabels[after.rightsStatus]}`,
      )
    }
    if (before.sourceOwner !== after.sourceOwner) {
      lines.push(`Chủ sở hữu: ${before.sourceOwner ?? '—'} → ${after.sourceOwner ?? '—'}`)
    }
    if (before.sourcePageUrl !== after.sourcePageUrl) {
      lines.push(`Trang nguồn: ${before.sourcePageUrl ?? '—'} → ${after.sourcePageUrl ?? '—'}`)
    }
    if (before.position !== after.position) {
      lines.push(`Vị trí: ${(before.position ?? 0) + 1} → ${(after.position ?? 0) + 1}`)
    }
  }
  if (lines.length === 0) return null
  return (
    <ul className="space-y-0.5 text-[11px] text-[#3b4152]">
      {lines.map((line) => (
        <li key={line} className="break-all">
          {line}
        </li>
      ))}
    </ul>
  )
}
