import { z } from 'zod'

// Admin catalog source media (images/videos) contracts. Owned by the catalog media workstream.
// Self-contained on purpose: no imports from index.ts to avoid circular module init.
export const adminCatalogMediaContractsVersion = z.literal(1)

const uuidSchema = z.string().uuid()
const expectedUpdatedAtSchema = z.string().min(1).max(80)
const reasonCodeSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/)
const ownerTextSchema = z.string().trim().min(1).max(160)
const httpsUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .regex(/^https:\/\/[^\s/@?#]+(?:[/?#][^\s]*)?$/, 'Must be an https URL')

/** Media kinds rendered by the public site. `still` is an ordered gallery image. */
export const adminSourceMediaKindSchema = z.enum([
  'poster',
  'landscape',
  'trailer',
  'cover',
  'still',
])
export type AdminSourceMediaKind = z.infer<typeof adminSourceMediaKindSchema>
export const adminSourceMediaImageKindSchema = z.enum(['poster', 'landscape', 'cover', 'still'])
export type AdminSourceMediaImageKind = z.infer<typeof adminSourceMediaImageKindSchema>

export const adminSourceMediaRightsStatusSchema = z.enum(['reference_only', 'licensed', 'rejected'])
export type AdminSourceMediaRightsStatus = z.infer<typeof adminSourceMediaRightsStatusSchema>

/** Path segment of the owner record: a movie row or an editorial content row. */
export const adminSourceMediaOwnerSchema = z.enum(['movies', 'content'])
export type AdminSourceMediaOwner = z.infer<typeof adminSourceMediaOwnerSchema>

export const adminSourceMediaUploadTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const
/** Same limit as the private artwork upload route. */
export const adminSourceMediaUploadMaxBytes = 15 * 1024 * 1024
export const adminSourceMediaMaxStills = 30

const youtubeIdPattern = /^[A-Za-z0-9_-]{11}$/

/** Extracts the 11-character video id from watch, youtu.be, shorts, embed, and live links. */
export function extractYoutubeVideoId(value: string): string | null {
  const input = value.trim()
  const match =
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[?#/].*)?$/i.exec(
      input,
    ) ??
    /^(?:https?:\/\/)?youtu\.be\/([A-Za-z0-9_-]{11})(?:[?#/].*)?$/i.exec(input) ??
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#].*)?$/i.exec(
      input,
    )
  const id = match?.[1]
  return id && youtubeIdPattern.test(id) ? id : null
}

/** Canonical stored form for trailers: https://www.youtube.com/watch?v=<id>. */
export function normalizeYoutubeUrl(value: string): string | null {
  const id = extractYoutubeVideoId(value)
  return id ? `https://www.youtube.com/watch?v=${id}` : null
}

export function youtubeThumbnailUrl(value: string): string | null {
  const id = extractYoutubeVideoId(value)
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null
}

export function isYoutubeUrl(value: string): boolean {
  return /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i.test(
    value.trim(),
  )
}

/* ------------------------------------------------------------- records */

export const adminSourceMediaItemSchema = z
  .object({
    id: uuidSchema,
    entityType: z.enum(['movie', 'content_entry']),
    entityId: uuidSchema,
    kind: adminSourceMediaKindSchema,
    position: z.number().int().min(0).max(99),
    sourceUrl: z.string().max(2048),
    sourcePageUrl: z.string().max(2048).nullable(),
    cloudinaryUrl: z.string().max(2048).nullable(),
    /** What the public site renders: Cloudinary copy when present, else the source URL. */
    displayUrl: z.string().max(2048),
    /** Trailer preview image, or the display URL for images. */
    thumbnailUrl: z.string().max(2048).nullable(),
    youtubeId: z.string().nullable(),
    sourceOwner: z.string().max(160),
    rightsStatus: adminSourceMediaRightsStatusSchema,
    capturedAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminSourceMediaItem = z.infer<typeof adminSourceMediaItemSchema>

export const adminSourceMediaRecordSchema = z
  .object({
    id: uuidSchema,
    entityType: z.enum(['movie', 'content_entry']),
    title: z.string(),
    status: z.string(),
    /** Whether a change is visible on the public site right away. */
    live: z.boolean(),
  })
  .strict()
export type AdminSourceMediaRecord = z.infer<typeof adminSourceMediaRecordSchema>

export const adminSourceMediaListResponseSchema = z
  .object({
    data: z
      .object({
        record: adminSourceMediaRecordSchema,
        items: z.array(adminSourceMediaItemSchema),
        uploadsEnabled: z.boolean(),
      })
      .strict(),
  })
  .strict()
export type AdminSourceMediaListResponse = z.infer<typeof adminSourceMediaListResponseSchema>

export const adminSourceMediaResponseSchema = z
  .object({ data: adminSourceMediaItemSchema })
  .strict()
export type AdminSourceMediaResponse = z.infer<typeof adminSourceMediaResponseSchema>

export const adminSourceMediaDeleteResponseSchema = z
  .object({ data: z.object({ id: uuidSchema, deleted: z.literal(true) }).strict() })
  .strict()

const auditStateSchema = z
  .object({
    kind: adminSourceMediaKindSchema.optional(),
    position: z.number().int().optional(),
    sourceUrl: z.string().optional(),
    sourcePageUrl: z.string().nullable().optional(),
    cloudinaryUrl: z.string().nullable().optional(),
    sourceOwner: z.string().optional(),
    rightsStatus: adminSourceMediaRightsStatusSchema.optional(),
  })
  .strict()

export const adminSourceMediaAuditEventSchema = z
  .object({
    id: z.string(),
    mediaId: uuidSchema,
    kind: adminSourceMediaKindSchema,
    action: z.enum(['created', 'updated', 'deleted']),
    before: auditStateSchema.nullable(),
    after: auditStateSchema.nullable(),
    actorId: uuidSchema.nullable(),
    permission: z.string().nullable(),
    reasonCode: z.string().nullable(),
    requestId: uuidSchema.nullable(),
    occurredAt: z.string(),
  })
  .strict()
export type AdminSourceMediaAuditEvent = z.infer<typeof adminSourceMediaAuditEventSchema>

export const adminSourceMediaAuditResponseSchema = z
  .object({ data: z.array(adminSourceMediaAuditEventSchema) })
  .strict()

export const adminSourceMediaThumbnailsQuerySchema = z
  .object({
    movieIds: z
      .string()
      .max(50 * 37)
      .regex(/^[0-9a-fA-F-]{36}(,[0-9a-fA-F-]{36}){0,49}$/),
  })
  .strict()

export const adminSourceMediaThumbnailsResponseSchema = z
  .object({
    data: z.array(
      z.object({ movieId: uuidSchema, posterUrl: z.string().max(2048).nullable() }).strict(),
    ),
  })
  .strict()
export type AdminSourceMediaThumbnail = z.infer<
  typeof adminSourceMediaThumbnailsResponseSchema
>['data'][number]

/* ------------------------------------------------------------ commands */

export const adminSourceMediaCreateSchema = z
  .object({
    kind: adminSourceMediaKindSchema,
    /** Image https URL, or any supported YouTube link for trailers (normalised server-side). */
    url: z.string().trim().min(1).max(2048),
    sourcePageUrl: httpsUrlSchema.nullable().optional(),
    sourceOwner: ownerTextSchema,
    rightsStatus: adminSourceMediaRightsStatusSchema,
    /** Still gallery slot; appended at the end when omitted. Ignored for single-slot kinds. */
    position: z.number().int().min(0).max(99).optional(),
    reasonCode: reasonCodeSchema.optional(),
  })
  .strict()
export type AdminSourceMediaCreate = z.infer<typeof adminSourceMediaCreateSchema>

export const adminSourceMediaUpdateSchema = z
  .object({
    expectedUpdatedAt: expectedUpdatedAtSchema,
    url: z.string().trim().min(1).max(2048).optional(),
    sourcePageUrl: httpsUrlSchema.nullable().optional(),
    sourceOwner: ownerTextSchema.optional(),
    rightsStatus: adminSourceMediaRightsStatusSchema.optional(),
    /** Still gallery slot; swaps with the occupant of the target slot. */
    position: z.number().int().min(0).max(99).optional(),
    reasonCode: reasonCodeSchema.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.url !== undefined ||
      value.sourcePageUrl !== undefined ||
      value.sourceOwner !== undefined ||
      value.rightsStatus !== undefined ||
      value.position !== undefined,
    { message: 'Nothing to change' },
  )
export type AdminSourceMediaUpdate = z.infer<typeof adminSourceMediaUpdateSchema>

export const adminSourceMediaDeleteSchema = z
  .object({ expectedUpdatedAt: expectedUpdatedAtSchema, reasonCode: reasonCodeSchema.optional() })
  .strict()
export type AdminSourceMediaDelete = z.infer<typeof adminSourceMediaDeleteSchema>

/**
 * Query string of the binary upload route. Without `replaceId` the upload creates a new
 * reference; with it, the uploaded file replaces that reference's image (optimistic check on
 * `expectedUpdatedAt`).
 */
export const adminSourceMediaUploadQuerySchema = z
  .object({
    kind: adminSourceMediaImageKindSchema,
    sourceOwner: ownerTextSchema,
    rightsStatus: adminSourceMediaRightsStatusSchema,
    position: z.coerce.number().int().min(0).max(99).optional(),
    replaceId: uuidSchema.optional(),
    expectedUpdatedAt: expectedUpdatedAtSchema.optional(),
    reasonCode: reasonCodeSchema.optional(),
  })
  .strict()
  .refine((value) => !value.replaceId || value.expectedUpdatedAt, {
    message: 'expectedUpdatedAt is required when replacing',
  })
export type AdminSourceMediaUploadQuery = z.infer<typeof adminSourceMediaUploadQuerySchema>

/* ------------------------------------------------------- draft discard */

/**
 * Permanently discards a movie or editorial draft that was never published. Only the
 * newest version of a version group in `draft` or `changes_requested` qualifies, so a
 * draft revision of a published record can be dropped while its published version stays.
 * The catalog audit log keeps a `discarded` event for the removed record.
 */
export const adminCatalogDraftDiscardSchema = z
  .object({ expectedUpdatedAt: expectedUpdatedAtSchema, reasonCode: reasonCodeSchema.optional() })
  .strict()
export type AdminCatalogDraftDiscard = z.infer<typeof adminCatalogDraftDiscardSchema>

export const adminCatalogDraftDiscardResponseSchema = z
  .object({ data: z.object({ id: uuidSchema, discarded: z.literal(true) }).strict() })
  .strict()
export type AdminCatalogDraftDiscardResponse = z.infer<
  typeof adminCatalogDraftDiscardResponseSchema
>
