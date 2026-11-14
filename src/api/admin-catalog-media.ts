import type {
  AdminCatalogDraftDiscard,
  AdminSourceMediaAuditEvent,
  AdminSourceMediaCreate,
  AdminSourceMediaDelete,
  AdminSourceMediaImageKind,
  AdminSourceMediaItem,
  AdminSourceMediaKind,
  AdminSourceMediaOwner,
  AdminSourceMediaRecord,
  AdminSourceMediaRightsStatus,
  AdminSourceMediaThumbnail,
  AdminSourceMediaUpdate,
} from '@cineverse/contracts'
import { createIdempotencyKey } from './public-api'
import { adminApiRequest, sendAdminMutation } from './admin'

export type {
  AdminCatalogDraftDiscard,
  AdminSourceMediaAuditEvent,
  AdminSourceMediaCreate,
  AdminSourceMediaDelete,
  AdminSourceMediaImageKind,
  AdminSourceMediaItem,
  AdminSourceMediaKind,
  AdminSourceMediaOwner,
  AdminSourceMediaRecord,
  AdminSourceMediaRightsStatus,
  AdminSourceMediaThumbnail,
  AdminSourceMediaUpdate,
}

export const sourceMediaUploadTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
/** Mirrors adminSourceMediaUploadMaxBytes (same limit as private artwork uploads). */
export const sourceMediaUploadMaxBytes = 15 * 1024 * 1024

export interface AdminSourceMediaList {
  record: AdminSourceMediaRecord
  items: AdminSourceMediaItem[]
  uploadsEnabled: boolean
}

const base = '/api/v1/admin/catalog'

function ownerRoute(owner: AdminSourceMediaOwner, recordId: string) {
  return `${base}/${owner}/${encodeURIComponent(recordId)}/source-media`
}

export function listAdminSourceMedia(
  owner: AdminSourceMediaOwner,
  recordId: string,
): Promise<{ data: AdminSourceMediaList }> {
  return adminApiRequest(ownerRoute(owner, recordId), { cache: 'no-store' })
}

export function listAdminSourceMediaAudit(
  owner: AdminSourceMediaOwner,
  recordId: string,
): Promise<{ data: AdminSourceMediaAuditEvent[] }> {
  return adminApiRequest(`${ownerRoute(owner, recordId)}/audit`, { cache: 'no-store' })
}

/** Poster (or landscape fallback) URL per movie, for list thumbnails. Max 50 ids. */
export function listAdminMoviePosterThumbnails(
  movieIds: string[],
): Promise<{ data: AdminSourceMediaThumbnail[] }> {
  const query = new URLSearchParams({ movieIds: movieIds.slice(0, 50).join(',') })
  return adminApiRequest(`${base}/source-media/thumbnails?${query.toString()}`, {
    cache: 'no-store',
  })
}

export function createAdminSourceMedia(
  owner: AdminSourceMediaOwner,
  recordId: string,
  input: AdminSourceMediaCreate,
  idempotencyKey?: string,
): Promise<{ data: AdminSourceMediaItem }> {
  return sendAdminMutation(ownerRoute(owner, recordId), {
    method: 'POST',
    body: input,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

export function updateAdminSourceMedia(
  mediaId: string,
  input: AdminSourceMediaUpdate,
  idempotencyKey?: string,
): Promise<{ data: AdminSourceMediaItem }> {
  return sendAdminMutation(`${base}/source-media/${encodeURIComponent(mediaId)}`, {
    method: 'PATCH',
    body: input,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

export function deleteAdminSourceMedia(
  mediaId: string,
  input: AdminSourceMediaDelete,
  idempotencyKey?: string,
): Promise<{ data: { id: string; deleted: true } }> {
  return sendAdminMutation(`${base}/source-media/${encodeURIComponent(mediaId)}`, {
    method: 'DELETE',
    body: input,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

/**
 * Permanently discards an unpublished movie draft (or the newest unpublished revision of a
 * published movie). The catalog keeps a `discarded` audit event.
 */
export function discardAdminMovieDraft(
  movieId: string,
  input: AdminCatalogDraftDiscard,
  idempotencyKey?: string,
): Promise<{ data: { id: string; discarded: true } }> {
  return sendAdminMutation(`${base}/movies/${encodeURIComponent(movieId)}`, {
    method: 'DELETE',
    body: input,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

/** Permanently discards an unpublished editorial content draft; audit history is kept. */
export function discardAdminContentDraft(
  contentId: string,
  input: AdminCatalogDraftDiscard,
  idempotencyKey?: string,
): Promise<{ data: { id: string; discarded: true } }> {
  return sendAdminMutation(`${base}/content/${encodeURIComponent(contentId)}`, {
    method: 'DELETE',
    body: input,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  })
}

/**
 * Uploads an image file. Without `replaceId` it creates a new reference of `kind`; with
 * `replaceId` + `expectedUpdatedAt` it replaces that reference's image.
 */
export function uploadAdminSourceMedia(
  owner: AdminSourceMediaOwner,
  recordId: string,
  file: File,
  options: {
    kind: AdminSourceMediaImageKind
    sourceOwner: string
    rightsStatus: AdminSourceMediaRightsStatus
    position?: number
    replaceId?: string
    expectedUpdatedAt?: string
    idempotencyKey?: string
  },
): Promise<{ data: AdminSourceMediaItem }> {
  const query = new URLSearchParams({
    kind: options.kind,
    sourceOwner: options.sourceOwner,
    rightsStatus: options.rightsStatus,
  })
  if (options.position !== undefined) query.set('position', String(options.position))
  if (options.replaceId) query.set('replaceId', options.replaceId)
  if (options.expectedUpdatedAt) query.set('expectedUpdatedAt', options.expectedUpdatedAt)
  return adminApiRequest(`${ownerRoute(owner, recordId)}/upload?${query.toString()}`, {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
      'Idempotency-Key': options.idempotencyKey ?? createIdempotencyKey(),
    },
    body: file,
    cache: 'no-store',
  })
}

/* ------------------------------------------------------------- YouTube */

/** Browser copy of the contracts helper (kept local so the UI bundle stays type-only). */
export function extractYoutubeId(value: string): string | null {
  const input = value.trim()
  const match =
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[?#/].*)?$/i.exec(
      input,
    ) ??
    /^(?:https?:\/\/)?youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#/].*)?$/i.exec(input) ??
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#].*)?$/i.exec(
      input,
    )
  return match?.[1] ?? null
}

export function normalizeYoutubeUrl(value: string): string | null {
  const id = extractYoutubeId(value)
  return id ? `https://www.youtube.com/watch?v=${id}` : null
}

export function youtubeThumbnail(id: string): string {
  return `https://img.youtube.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`
}

export function youtubeEmbed(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`
}
