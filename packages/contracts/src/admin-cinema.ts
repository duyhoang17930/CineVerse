import { z } from 'zod'

// Admin cinema staff contracts. Owned by the cinema admin workstream.
// Self-contained on purpose: index.ts re-exports this module, so importing from it here
// would create a circular initialisation order.
export const adminCinemaContractsVersion = z.literal(1)

const slug = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const localeSchema = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/)
const uuid = z.string().uuid()
const isoString = z.string().min(1).max(64)
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
const httpsUrl = z
  .string()
  .trim()
  .max(1000)
  .regex(/^https:\/\/[^\s]+$/)
const phone = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[+0-9() ./-]+$/)
const optionalNullable = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' || value === undefined ? null : value), schema.nullable())

export const adminCinemaStatusSchema = z.enum([
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
])
export type AdminCinemaStatus = z.infer<typeof adminCinemaStatusSchema>
export const adminCinemaSalesStateSchema = z.enum(['open', 'closed', 'cancelled'])
export type AdminCinemaSalesState = z.infer<typeof adminCinemaSalesStateSchema>

export const adminCinemaEntitySchema = z.enum([
  'cities',
  'venues',
  'auditoriums',
  'auditorium_layouts',
  'sessions',
  'ticket_classes',
  'pricing_rules',
])
export type AdminCinemaEntity = z.infer<typeof adminCinemaEntitySchema>

const pageSchema = z
  .object({ limit: z.number().int().positive(), nextCursor: z.string().nullable() })
  .strict()

/* ---------------------------------------------------------------- commands */

export const adminCinemaReasonCodeSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/)

export const adminCinemaWorkflowActionSchema = z.enum([
  'submit',
  'request_changes',
  'return_to_draft',
  'publish',
  'archive',
])
export type AdminCinemaWorkflowAction = z.infer<typeof adminCinemaWorkflowActionSchema>

export const adminCinemaWorkflowCommandSchema = z
  .object({
    action: adminCinemaWorkflowActionSchema,
    expectedUpdatedAt: isoString,
    reasonCode: adminCinemaReasonCodeSchema.optional(),
  })
  .strict()
export type AdminCinemaWorkflowCommand = z.infer<typeof adminCinemaWorkflowCommandSchema>

export const adminCinemaSessionActionSchema = z.enum([
  'submit',
  'request_changes',
  'return_to_draft',
  'publish',
  'archive',
  'open_sales',
  'close_sales',
  'cancel',
])
export type AdminCinemaSessionAction = z.infer<typeof adminCinemaSessionActionSchema>
export const adminCinemaSessionCommandSchema = z
  .object({
    action: adminCinemaSessionActionSchema,
    expectedUpdatedAt: isoString,
    reasonCode: adminCinemaReasonCodeSchema.optional(),
  })
  .strict()
  .superRefine((command, context) => {
    if (command.action === 'cancel' && !command.reasonCode) {
      context.addIssue({ code: 'custom', path: ['reasonCode'], message: 'A cancel reason is required.' })
    }
  })
export type AdminCinemaSessionCommand = z.infer<typeof adminCinemaSessionCommandSchema>

export const adminCinemaDeleteCommandSchema = z
  .object({ expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaDeleteCommand = z.infer<typeof adminCinemaDeleteCommandSchema>
export const adminCinemaDeleteResponseSchema = z
  .object({ data: z.object({ id: uuid, deleted: z.literal(true) }).strict() })
  .strict()

/* ------------------------------------------------------------------ cities */

export const adminCinemaCityInputSchema = z
  .object({
    slug,
    name: z.string().trim().min(1).max(120),
    timezone: z.string().trim().min(1).max(80),
    countryCode: z.string().regex(/^[A-Z]{2}$/),
  })
  .strict()
export type AdminCinemaCityInput = z.infer<typeof adminCinemaCityInputSchema>
export const adminCinemaCityUpdateSchema = adminCinemaCityInputSchema
  .extend({ expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaCityUpdate = z.infer<typeof adminCinemaCityUpdateSchema>

export const adminCinemaCitySchema = z
  .object({
    id: uuid,
    slug,
    name: z.string().min(1).max(120),
    timezone: z.string().min(1).max(80),
    countryCode: z.string().length(2),
    status: adminCinemaStatusSchema,
    venueCount: z.number().int().nonnegative(),
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
  })
  .strict()
export type AdminCinemaCity = z.infer<typeof adminCinemaCitySchema>
export const adminCinemaCityQuerySchema = z
  .object({
    status: adminCinemaStatusSchema.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: uuid.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
export type AdminCinemaCityQuery = z.infer<typeof adminCinemaCityQuerySchema>
export const adminCinemaCityListResponseSchema = z
  .object({ data: z.array(adminCinemaCitySchema).max(100), page: pageSchema })
  .strict()
export const adminCinemaCityResponseSchema = z.object({ data: adminCinemaCitySchema }).strict()

/* ------------------------------------------------------------------ venues */

export const adminCinemaContactSchema = z
  .object({
    kind: z.enum(['phone', 'website', 'map']),
    label: z.string().trim().min(1).max(100),
    value: z.string().trim().min(1).max(1000),
  })
  .strict()
  .superRefine((contact, context) => {
    const valid =
      contact.kind === 'phone'
        ? /^[+0-9() ./-]+$/.test(contact.value)
        : /^https:\/\/[^\s]+$/.test(contact.value)
    if (!valid) context.addIssue({ code: 'custom', path: ['value'], message: 'Invalid contact value.' })
  })
export type AdminCinemaContact = z.infer<typeof adminCinemaContactSchema>
export const adminCinemaFacilitySchema = z
  .object({ slug, name: z.string().trim().min(1).max(120) })
  .strict()
export type AdminCinemaFacility = z.infer<typeof adminCinemaFacilitySchema>

export const adminCinemaVenueInputSchema = z
  .object({
    cityId: uuid,
    slug,
    name: z.string().trim().min(1).max(180),
    address: z.string().trim().min(1).max(500),
    phone: optionalNullable(phone),
    websiteUrl: optionalNullable(httpsUrl),
    contacts: z.array(adminCinemaContactSchema).max(20).default([]),
    facilities: z.array(adminCinemaFacilitySchema).max(50).default([]),
  })
  .strict()
export type AdminCinemaVenueInput = z.input<typeof adminCinemaVenueInputSchema>
export type AdminCinemaVenueInputParsed = z.infer<typeof adminCinemaVenueInputSchema>
export const adminCinemaVenueUpdateSchema = adminCinemaVenueInputSchema
  .extend({ expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaVenueUpdate = z.input<typeof adminCinemaVenueUpdateSchema>

export const adminCinemaLayoutVersionSchema = z
  .object({
    id: uuid,
    version: z.number().int().positive(),
    seatCount: z.number().int().min(1).max(5000),
    status: adminCinemaStatusSchema,
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
    sessionCount: z.number().int().nonnegative(),
  })
  .strict()
export type AdminCinemaLayoutVersion = z.infer<typeof adminCinemaLayoutVersionSchema>

export const adminCinemaAuditoriumSchema = z
  .object({
    id: uuid,
    venueId: uuid,
    code: z.string().min(1).max(50),
    name: z.string().min(1).max(120),
    status: adminCinemaStatusSchema,
    publishedAt: isoString.nullable(),
    updatedAt: isoString,
    layouts: z.array(adminCinemaLayoutVersionSchema).max(100),
  })
  .strict()
export type AdminCinemaAuditorium = z.infer<typeof adminCinemaAuditoriumSchema>

export const adminCinemaRightsStatusSchema = z.enum(['unverified', 'approved', 'rejected', 'expired'])
export type AdminCinemaRightsStatus = z.infer<typeof adminCinemaRightsStatusSchema>
export const adminCinemaGalleryImageSchema = z
  .object({
    assetId: uuid,
    position: z.number().int().nonnegative(),
    altText: z.string().min(1).max(300),
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
    rightsStatus: adminCinemaRightsStatusSchema,
    rightsOwner: z.string().max(200).nullable(),
    licenseReference: z.string().max(300).nullable(),
    rightsStart: isoString.nullable(),
    rightsEnd: isoString.nullable(),
    createdAt: isoString,
    previewUrl: z.string().max(2000).nullable(),
  })
  .strict()
export type AdminCinemaGalleryImage = z.infer<typeof adminCinemaGalleryImageSchema>
export const adminCinemaGalleryUploadMetadataSchema = z
  .object({
    altText: z.string().trim().min(1).max(300),
    rightsOwner: optionalNullable(z.string().trim().min(1).max(200)).optional(),
    licenseReference: optionalNullable(z.string().trim().min(1).max(300)).optional(),
  })
  .strict()
export type AdminCinemaGalleryUploadMetadata = z.input<typeof adminCinemaGalleryUploadMetadataSchema>
export const adminCinemaMediaUpdateSchema = z
  .object({
    venueId: uuid,
    altText: z.string().trim().min(1).max(300),
    rightsStatus: adminCinemaRightsStatusSchema,
    rightsOwner: optionalNullable(z.string().trim().min(1).max(200)),
    licenseReference: optionalNullable(z.string().trim().min(1).max(300)),
    rightsStart: optionalNullable(z.string().datetime({ offset: true })),
    rightsEnd: optionalNullable(z.string().datetime({ offset: true })),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.rightsStatus === 'approved' && (!value.rightsOwner || !value.licenseReference)) {
      context.addIssue({
        code: 'custom',
        path: ['licenseReference'],
        message: 'Approved rights need an owner and a licence reference.',
      })
    }
    if (value.rightsStart && value.rightsEnd && Date.parse(value.rightsEnd) <= Date.parse(value.rightsStart)) {
      context.addIssue({ code: 'custom', path: ['rightsEnd'], message: 'Invalid rights window.' })
    }
  })
export type AdminCinemaMediaUpdate = z.input<typeof adminCinemaMediaUpdateSchema>
export const adminCinemaGalleryOrderSchema = z
  .object({ assetIds: z.array(uuid).max(100) })
  .strict()
  .refine((value) => new Set(value.assetIds).size === value.assetIds.length, 'Duplicate images.')
export type AdminCinemaGalleryOrder = z.infer<typeof adminCinemaGalleryOrderSchema>

export const adminCinemaVenueManageSchema = z
  .object({
    id: uuid,
    slug,
    name: z.string().min(1).max(180),
    cityId: uuid,
    citySlug: slug,
    cityName: z.string().min(1).max(120),
    cityStatus: adminCinemaStatusSchema,
    timezone: z.string().min(1).max(80),
    address: z.string().min(1).max(500),
    phone: z.string().max(40).nullable(),
    websiteUrl: z.string().max(1000).nullable(),
    status: adminCinemaStatusSchema,
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
    contacts: z.array(adminCinemaContactSchema).max(100),
    facilities: z.array(adminCinemaFacilitySchema).max(200),
    auditoriums: z.array(adminCinemaAuditoriumSchema).max(200),
    gallery: z.array(adminCinemaGalleryImageSchema).max(100),
    upcomingSessionCount: z.number().int().nonnegative(),
  })
  .strict()
export type AdminCinemaVenueManage = z.infer<typeof adminCinemaVenueManageSchema>
export const adminCinemaVenueManageResponseSchema = z
  .object({ data: adminCinemaVenueManageSchema })
  .strict()
export const adminCinemaFacilityListResponseSchema = z
  .object({ data: z.array(adminCinemaFacilitySchema).max(500) })
  .strict()

/* ------------------------------------------------------ auditoriums/layouts */

export const adminCinemaAuditoriumInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .regex(/^[A-Za-z0-9 ._-]+$/),
    name: z.string().trim().min(1).max(120),
  })
  .strict()
export type AdminCinemaAuditoriumInput = z.infer<typeof adminCinemaAuditoriumInputSchema>
export const adminCinemaAuditoriumUpdateSchema = adminCinemaAuditoriumInputSchema
  .extend({ expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaAuditoriumUpdate = z.infer<typeof adminCinemaAuditoriumUpdateSchema>
export const adminCinemaAuditoriumResponseSchema = z
  .object({ data: adminCinemaAuditoriumSchema })
  .strict()

const rowLabel = z.string().regex(/^[A-Z]{1,2}$/)
export const adminCinemaLayoutSpecSchema = z
  .object({
    rows: z.number().int().min(1).max(26),
    seatsPerRow: z.number().int().min(1).max(60),
    aisleAfter: z.array(z.number().int().min(1).max(59)).max(6).default([]),
    vipRows: z.array(rowLabel).max(26).default([]),
    coupleRows: z.array(rowLabel).max(26).default([]),
    blockedSeats: z.array(z.string().regex(/^[A-Z]{1,2}\d{1,3}$/)).max(500).default([]),
  })
  .strict()
export type AdminCinemaLayoutSpec = z.input<typeof adminCinemaLayoutSpecSchema>
export type AdminCinemaLayoutSpecParsed = z.infer<typeof adminCinemaLayoutSpecSchema>
export const adminCinemaLayoutCreateSchema = z
  .object({ spec: adminCinemaLayoutSpecSchema })
  .strict()
export type AdminCinemaLayoutCreate = z.input<typeof adminCinemaLayoutCreateSchema>
export const adminCinemaLayoutUpdateSchema = z
  .object({ spec: adminCinemaLayoutSpecSchema, expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaLayoutUpdate = z.input<typeof adminCinemaLayoutUpdateSchema>

export interface AdminCinemaSeatGroup {
  id: string
  row: string
  column: number
  places: string[]
  type: 'single' | 'vip' | 'couple' | 'triple'
  status: 'active' | 'blocked'
}
export interface AdminCinemaSeatLayout {
  groups: AdminCinemaSeatGroup[]
}

const seatGroupResponseSchema = z
  .object({
    id: z.string().min(1).max(32),
    row: z.string().min(1).max(8),
    column: z.number().int().min(1).max(500),
    places: z.array(z.string().min(1).max(32)).min(1).max(3),
    type: z.enum(['single', 'vip', 'couple', 'triple']),
    status: z.enum(['active', 'blocked']).default('active'),
  })
  .strict()
export const adminCinemaLayoutDetailSchema = z
  .object({
    id: uuid,
    auditoriumId: uuid,
    auditoriumCode: z.string().min(1).max(50),
    venueId: uuid,
    version: z.number().int().positive(),
    seatCount: z.number().int().min(1).max(5000),
    status: adminCinemaStatusSchema,
    layout: z.object({ groups: z.array(seatGroupResponseSchema).max(5000) }).strict(),
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
  })
  .strict()
export type AdminCinemaLayoutDetail = z.infer<typeof adminCinemaLayoutDetailSchema>
export const adminCinemaLayoutResponseSchema = z
  .object({ data: adminCinemaLayoutDetailSchema })
  .strict()

function rowName(index: number): string {
  return String.fromCharCode(65 + index)
}

/**
 * Builds a seat layout from a rows × seats grid. Aisles add a one-column gap after the given
 * seat positions; couple rows pair neighbouring seats into one two-place group. The physical
 * place count is returned as `seatCount` and always matches the generated groups.
 */
export function generateCinemaSeatLayout(input: AdminCinemaLayoutSpec): {
  layout: AdminCinemaSeatLayout
  seatCount: number
} {
  const spec = adminCinemaLayoutSpecSchema.parse(input)
  const aisles = new Set(spec.aisleAfter)
  const vip = new Set(spec.vipRows)
  const couple = new Set(spec.coupleRows)
  const blocked = new Set(spec.blockedSeats)
  const groups: AdminCinemaSeatGroup[] = []
  let seatCount = 0
  for (let rowIndex = 0; rowIndex < spec.rows; rowIndex += 1) {
    const row = rowName(rowIndex)
    let column = 0
    let seat = 1
    while (seat <= spec.seatsPerRow) {
      column += 1
      const pair = couple.has(row) && seat + 1 <= spec.seatsPerRow && !aisles.has(seat)
      const places = pair ? [`${row}${seat}`, `${row}${seat + 1}`] : [`${row}${seat}`]
      const type: AdminCinemaSeatGroup['type'] = pair ? 'couple' : vip.has(row) ? 'vip' : 'single'
      groups.push({
        id: `${row}-${column}`,
        row,
        column,
        places,
        type,
        status: places.some((place) => blocked.has(place)) ? 'blocked' : 'active',
      })
      seatCount += places.length
      const lastSeat = seat + places.length - 1
      if (aisles.has(lastSeat)) column += 1
      seat = lastSeat + 1
    }
  }
  return { layout: { groups }, seatCount }
}

/** Best-effort reverse of {@link generateCinemaSeatLayout} for editing a stored draft layout. */
export function inferCinemaLayoutSpec(layout: AdminCinemaSeatLayout): AdminCinemaLayoutSpecParsed {
  const rows = [...new Set(layout.groups.map((group) => group.row))]
  const seatsPerRow = Math.max(
    1,
    ...rows.map((row) =>
      layout.groups
        .filter((group) => group.row === row)
        .reduce((total, group) => total + group.places.length, 0),
    ),
  )
  const firstRow = layout.groups
    .filter((group) => group.row === rows[0])
    .sort((left, right) => left.column - right.column)
  const aisleAfter: number[] = []
  let seat = 0
  for (const [index, group] of firstRow.entries()) {
    seat += group.places.length
    const next = firstRow[index + 1]
    if (next && next.column > group.column + 1) aisleAfter.push(seat)
  }
  return {
    rows: Math.min(26, Math.max(1, rows.length)),
    seatsPerRow: Math.min(60, seatsPerRow),
    aisleAfter: aisleAfter.slice(0, 6),
    vipRows: rows.filter((row) =>
      layout.groups.some((group) => group.row === row && group.type === 'vip'),
    ),
    coupleRows: rows.filter((row) =>
      layout.groups.some((group) => group.row === row && group.type === 'couple'),
    ),
    blockedSeats: layout.groups
      .filter((group) => group.status === 'blocked')
      .flatMap((group) => group.places)
      .slice(0, 500),
  }
}

/* --------------------------------------------------------------- sessions */

export const adminCinemaSessionInputSchema = z
  .object({
    movieSlug: slug,
    auditoriumId: uuid,
    layoutVersion: z.number().int().positive(),
    formatSlug: slug,
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }),
  })
  .strict()
  .superRefine((session, context) => {
    const start = Date.parse(session.startsAt)
    const end = Date.parse(session.endsAt)
    if (!(end > start)) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'End must be after start.' })
    }
    if (end - start > 8 * 60 * 60 * 1000) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'A session is at most 8 hours.' })
    }
  })
export type AdminCinemaSessionInput = z.infer<typeof adminCinemaSessionInputSchema>
export const adminCinemaSessionUpdateSchema = z
  .object({ session: adminCinemaSessionInputSchema, expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaSessionUpdate = z.infer<typeof adminCinemaSessionUpdateSchema>

export const adminCinemaSessionSchema = z
  .object({
    id: uuid,
    version: z.number().int().positive(),
    movieSlug: slug,
    venueId: uuid,
    venueSlug: slug,
    venueName: z.string().min(1).max(180),
    cityName: z.string().min(1).max(120),
    timezone: z.string().min(1).max(80),
    auditoriumId: uuid,
    auditoriumCode: z.string().min(1).max(50),
    auditoriumName: z.string().min(1).max(120),
    layoutVersion: z.number().int().positive(),
    seatCount: z.number().int().nonnegative(),
    formatSlug: slug,
    startsAt: isoString,
    endsAt: isoString,
    status: adminCinemaStatusSchema,
    salesState: adminCinemaSalesStateSchema,
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
  })
  .strict()
export type AdminCinemaSession = z.infer<typeof adminCinemaSessionSchema>
export const adminCinemaSessionQuerySchema = z
  .object({
    from: z.string().datetime({ offset: true }),
    to: z.string().datetime({ offset: true }),
    venueId: uuid.optional(),
    auditoriumId: uuid.optional(),
    movieSlug: slug.optional(),
    status: adminCinemaStatusSchema.optional(),
    salesState: adminCinemaSalesStateSchema.optional(),
    cursor: z.string().max(512).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strict()
  .superRefine((query, context) => {
    const span = Date.parse(query.to) - Date.parse(query.from)
    if (!(span > 0) || span > 32 * 24 * 60 * 60 * 1000) {
      context.addIssue({ code: 'custom', path: ['to'], message: 'Range must be 1 to 32 days.' })
    }
  })
export type AdminCinemaSessionQuery = z.infer<typeof adminCinemaSessionQuerySchema>
export const adminCinemaSessionListResponseSchema = z
  .object({ data: z.array(adminCinemaSessionSchema).max(200), page: pageSchema })
  .strict()
export const adminCinemaSessionResponseSchema = z
  .object({ data: adminCinemaSessionSchema })
  .strict()

/* ---------------------------------------------------------- ticket classes */

export const adminCinemaTicketClassInputSchema = z
  .object({ slug, locale: localeSchema, label: z.string().trim().min(1).max(120) })
  .strict()
export type AdminCinemaTicketClassInput = z.infer<typeof adminCinemaTicketClassInputSchema>
export const adminCinemaTicketClassUpdateSchema = adminCinemaTicketClassInputSchema
  .extend({ expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaTicketClassUpdate = z.infer<typeof adminCinemaTicketClassUpdateSchema>
export const adminCinemaTicketClassSchema = z
  .object({
    id: uuid,
    slug,
    locale: localeSchema,
    label: z.string().min(1).max(120),
    status: adminCinemaStatusSchema,
    pricingRuleCount: z.number().int().nonnegative(),
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
  })
  .strict()
export type AdminCinemaTicketClass = z.infer<typeof adminCinemaTicketClassSchema>
export const adminCinemaTicketClassQuerySchema = z
  .object({
    status: adminCinemaStatusSchema.optional(),
    locale: localeSchema.optional(),
    cursor: uuid.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
export type AdminCinemaTicketClassQuery = z.infer<typeof adminCinemaTicketClassQuerySchema>
export const adminCinemaTicketClassListResponseSchema = z
  .object({ data: z.array(adminCinemaTicketClassSchema).max(100), page: pageSchema })
  .strict()
export const adminCinemaTicketClassResponseSchema = z
  .object({ data: adminCinemaTicketClassSchema })
  .strict()

/* ------------------------------------------------------------ price rules */

const moneyAmount = z.union([
  z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  z.string().regex(/^\d{1,15}$/).transform(Number),
])
export const adminCinemaPriceRuleInputSchema = z
  .object({
    venueId: uuid,
    ticketClassId: uuid,
    formatSlug: optionalNullable(slug),
    dayOfWeek: z.number().int().min(0).max(6),
    startsLocalTime: localTime,
    endsLocalTime: localTime,
    validFrom: dateString,
    validUntil: optionalNullable(dateString),
    priority: z.number().int().min(-100).max(100).default(0),
    amount: moneyAmount.refine((value) => value > 0, 'Amount must be positive.'),
    feeAmount: moneyAmount.default(0),
    currency: z.string().regex(/^[A-Z]{3}$/).default('VND'),
  })
  .strict()
  .superRefine((rule, context) => {
    if (rule.endsLocalTime.slice(0, 5) <= rule.startsLocalTime.slice(0, 5)) {
      context.addIssue({ code: 'custom', path: ['endsLocalTime'], message: 'End must be after start.' })
    }
    if (rule.validUntil && rule.validUntil < rule.validFrom) {
      context.addIssue({ code: 'custom', path: ['validUntil'], message: 'Invalid validity range.' })
    }
  })
export type AdminCinemaPriceRuleInput = z.input<typeof adminCinemaPriceRuleInputSchema>
export type AdminCinemaPriceRuleInputParsed = z.infer<typeof adminCinemaPriceRuleInputSchema>
export const adminCinemaPriceRuleUpdateSchema = z
  .object({ rule: adminCinemaPriceRuleInputSchema, expectedUpdatedAt: isoString })
  .strict()
export type AdminCinemaPriceRuleUpdate = z.input<typeof adminCinemaPriceRuleUpdateSchema>
export const adminCinemaPriceRuleRevisionSchema = z
  .object({ expectedUpdatedAt: isoString })
  .strict()

export const adminCinemaPriceRuleSchema = z
  .object({
    id: uuid,
    version: z.number().int().positive(),
    venueId: uuid,
    venueSlug: slug,
    venueName: z.string().min(1).max(180),
    ticketClassId: uuid,
    ticketClassSlug: slug,
    ticketClassLabel: z.string().min(1).max(120),
    formatSlug: slug.nullable(),
    dayOfWeek: z.number().int().min(0).max(6),
    startsLocalTime: z.string(),
    endsLocalTime: z.string(),
    validFrom: dateString,
    validUntil: dateString.nullable(),
    priority: z.number().int(),
    amount: z.string(),
    feeAmount: z.string(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    status: adminCinemaStatusSchema,
    hasNewerVersion: z.boolean(),
    publishedAt: isoString.nullable(),
    createdAt: isoString,
    updatedAt: isoString,
  })
  .strict()
export type AdminCinemaPriceRule = z.infer<typeof adminCinemaPriceRuleSchema>
export const adminCinemaPriceRuleQuerySchema = z
  .object({
    venueId: uuid.optional(),
    ticketClassId: uuid.optional(),
    status: adminCinemaStatusSchema.optional(),
    dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: uuid.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict()
export type AdminCinemaPriceRuleQuery = z.infer<typeof adminCinemaPriceRuleQuerySchema>
export const adminCinemaPriceRuleListResponseSchema = z
  .object({ data: z.array(adminCinemaPriceRuleSchema).max(100), page: pageSchema })
  .strict()
export const adminCinemaPriceRuleResponseSchema = z
  .object({ data: adminCinemaPriceRuleSchema })
  .strict()

/* ------------------------------------------------------------------ audit */

export const adminCinemaAuditQuerySchema = z
  .object({ entityType: adminCinemaEntitySchema, entityId: uuid })
  .strict()
export type AdminCinemaAuditQuery = z.infer<typeof adminCinemaAuditQuerySchema>
export const adminCinemaAuditEventSchema = z
  .object({
    id: z.string(),
    entityType: z.string(),
    entityId: uuid,
    action: z.string(),
    fromStatus: z.string().nullable(),
    toStatus: z.string(),
    actorId: uuid.nullable(),
    reasonCode: z.string().nullable(),
    occurredAt: isoString,
  })
  .strict()
export type AdminCinemaAuditEvent = z.infer<typeof adminCinemaAuditEventSchema>
export const adminCinemaAuditResponseSchema = z
  .object({ data: z.array(adminCinemaAuditEventSchema).max(200) })
  .strict()

/* --------------------------------------------------------------- overview */

const statusCountsSchema = z
  .object({
    draft: z.number().int().nonnegative(),
    in_review: z.number().int().nonnegative(),
    changes_requested: z.number().int().nonnegative(),
    published: z.number().int().nonnegative(),
    archived: z.number().int().nonnegative(),
  })
  .strict()
export type AdminCinemaStatusCounts = z.infer<typeof statusCountsSchema>

export const adminCinemaOverviewSchema = z
  .object({
    generatedAt: isoString,
    counts: z
      .object({
        cities: statusCountsSchema,
        venues: statusCountsSchema,
        auditoriums: statusCountsSchema,
        layouts: statusCountsSchema,
        sessions: statusCountsSchema,
        ticketClasses: statusCountsSchema,
        pricingRules: statusCountsSchema,
      })
      .strict(),
    salesStates: z
      .object({
        open: z.number().int().nonnegative(),
        closed: z.number().int().nonnegative(),
        cancelled: z.number().int().nonnegative(),
      })
      .strict(),
    upcomingSessions: z.number().int().nonnegative(),
    upcomingOpenSessions: z.number().int().nonnegative(),
    publishedSeats: z.number().int().nonnegative(),
    sessionsPerDay: z
      .array(
        z
          .object({
            date: dateString,
            total: z.number().int().nonnegative(),
            published: z.number().int().nonnegative(),
            open: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .max(31),
  })
  .strict()
export type AdminCinemaOverview = z.infer<typeof adminCinemaOverviewSchema>
export const adminCinemaOverviewResponseSchema = z
  .object({ data: adminCinemaOverviewSchema })
  .strict()
