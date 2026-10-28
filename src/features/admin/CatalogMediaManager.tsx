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
        'Image uploaded as private draft artwork. It will appear publicly after rights approval and publication.',
      )
      setFile(null)
      setAltText('')
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError ? reason.message : 'The image could not be uploaded.',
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
          ? 'Image rights approved.'
          : action === 'reject'
            ? 'Image rights rejected.'
            : 'Image rights marked expired.',
      )
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'The rights decision could not be saved.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function unlink(item: CatalogMediaItem) {
    if (!editable || !canEdit) return
    if (
      !window.confirm(
        'Remove this image from the draft? The original file and audit history will be retained.',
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
      setNotice('Image removed from this draft. Its file and history are retained.')
      onRefresh()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'The image could not be removed from this draft.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold">Media and rights</h2>
          <p className="mt-1 text-xs leading-5 text-[#777781]">
            Private images are served publicly only while approved rights are active.
          </p>
        </div>
        <span className="rounded-full bg-[#f5f5f6] px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#686873]">
          {artworks.length} {artworks.length === 1 ? 'image' : 'images'}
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
                      <p className="text-xs font-extrabold capitalize">{item.variant}</p>
                      <p className="mt-1 text-xs text-[#666671]">Alt text: {item.altText}</p>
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
                    <InfoRow label="Rights owner" value={item.rightsOwner || 'Not recorded'} />
                    <InfoRow
                      label="License reference"
                      value={item.licenseReference || 'Not recorded'}
                    />
                    <InfoRow
                      label="Image dimensions"
                      value={
                        item.width && item.height
                          ? `${item.width} × ${item.height} px`
                          : 'Not recorded'
                      }
                    />
                    <InfoRow
                      label="Rights start"
                      value={item.rightsStart ? formatDate(item.rightsStart) : 'No start date'}
                    />
                    <InfoRow
                      label="Rights end"
                      value={item.rightsEnd ? formatDate(item.rightsEnd) : 'No end date'}
                    />
                  </dl>
                </div>
              </div>
              {canReview && item.rightsStatus === 'unverified' && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e6e6e9] pt-3">
                  <input
                    aria-label="Rights decision reason code"
                    className="admin-input min-w-48 flex-1"
                    placeholder="Reason code (required)"
                    value={reasonCode}
                    onChange={(event) => setReasonCode(event.target.value)}
                  />
                  <button
                    className="admin-button admin-button-secondary"
                    disabled={busy || !reasonCode.trim()}
                    onClick={() => void review(item, 'reject')}
                  >
                    Reject rights
                  </button>
                  <button
                    className="admin-button admin-button-primary"
                    disabled={busy || !reasonCode.trim()}
                    onClick={() => void review(item, 'approve')}
                  >
                    Approve rights
                  </button>
                </div>
              )}
              {canReview &&
                item.rightsStatus !== 'expired' &&
                item.rightsEnd !== null &&
                Date.parse(item.rightsEnd) <= Date.now() && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#e6e6e9] pt-3">
                    <input
                      aria-label="Rights expiration reason code"
                      className="admin-input min-w-48 flex-1"
                      placeholder="Reason code (required)"
                      value={reasonCode}
                      onChange={(event) => setReasonCode(event.target.value)}
                    />
                    <button
                      className="admin-button admin-button-secondary"
                      disabled={busy || !reasonCode.trim()}
                      onClick={() => void review(item, 'expire')}
                    >
                      Mark rights expired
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
                    Remove from draft
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-[#f8f8f9] p-4 text-xs text-[#777781]">
          No artwork is linked to this record.
        </p>
      )}

      {canUpload && editable && (
        <form
          className="mt-5 space-y-4 border-t border-[#ededf0] pt-5"
          onSubmit={(event) => void upload(event)}
        >
          <div>
            <h3 className="text-xs font-extrabold">Upload image to this draft</h3>
            <p className="mt-1 text-xs text-[#777781]">
              JPEG, PNG, WebP, or AVIF · up to 15 MB. Newly uploaded files stay private until
              approved.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-[#55555f]">
              <span>Image position</span>
              <select
                className="admin-input w-full"
                value={variant}
                onChange={(event) => setVariant(event.target.value)}
              >
                {variants.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#55555f]">
              <span>Image file</span>
              <input
                className="admin-input w-full"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null
                  setFile(selected && selected.size <= 15 * 1024 * 1024 ? selected : null)
                  if (selected && selected.size > 15 * 1024 * 1024)
                    setError('Choose an image no larger than 15 MB.')
                  else setError('')
                }}
                required
              />
            </label>
            <TextField
              label="Alt text"
              value={altText}
              onChange={setAltText}
              required
              maxLength={300}
            />
            <TextField
              label="Rights owner"
              value={rightsOwner}
              onChange={setRightsOwner}
              required
              maxLength={200}
            />
            <TextField
              label="License reference"
              value={licenseReference}
              onChange={setLicenseReference}
              required
              maxLength={500}
            />
            <TextField
              label="Rights start (optional)"
              value={rightsStart}
              onChange={setRightsStart}
              type="date"
            />
            <TextField
              label="Rights end (optional)"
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
            {busy ? 'Saving…' : 'Upload image'}
          </button>
        </form>
      )}
      {canUpload && !editable && (
        <p className="mt-4 border-t border-[#ededf0] pt-4 text-xs text-[#777781]">
          Images can be added while a record is a draft or has changes requested.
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
      {status}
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
    : new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}
