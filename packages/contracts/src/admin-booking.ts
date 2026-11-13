import { z } from 'zod'

// Admin booking staff contracts. Owned by the booking admin workstream.
// Self-contained on purpose: no imports from index.ts to avoid circular module init.
export const adminBookingContractsVersion = z.literal(1)

const localeSchema = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/)
const offerCodeSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const currencySchema = z.string().regex(/^[A-Z]{3}$/)
const uuidSchema = z.string().uuid()
const isoDateTimeSchema = z.string().datetime({ offset: true })
/** Non-negative integer minor amount (VND has no minor unit), transported as a string. */
const amountInputSchema = z.union([
  z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  z
    .string()
    .regex(/^(0|[1-9][0-9]{0,14})$/)
    .transform(Number),
])
const positiveAmountInputSchema = amountInputSchema.refine((value) => value > 0, {
  message: 'Must be positive',
})
const ownerTextSchema = z.string().trim().min(1).max(160)
const referenceTextSchema = z.string().trim().min(1).max(1_000)
const expectedUpdatedAtSchema = z.string().min(10).max(64)

export const adminOfferStatusSchema = z.enum(['draft', 'published', 'archived'])
export type AdminOfferStatus = z.infer<typeof adminOfferStatusSchema>

/* ------------------------------------------------------------- queries */

export const adminBookingOfferListQuerySchema = z
  .object({
    locale: localeSchema.optional(),
    status: adminOfferStatusSchema.optional(),
    current: z.enum(['true', 'false']).optional(),
    q: z.string().trim().max(80).optional(),
    cursor: uuidSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminBookingOfferListQuery = z.infer<typeof adminBookingOfferListQuerySchema>

export const adminBookingOrderStatusSchema = z.enum([
  'awaiting_payment',
  'cancelled',
  'expired',
  'paid',
  'confirmed',
  'reconciliation',
])
export type AdminBookingOrderStatus = z.infer<typeof adminBookingOrderStatusSchema>

export const adminBookingOrderQuerySchema = z
  .object({
    status: adminBookingOrderStatusSchema.optional(),
    cursor: uuidSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminBookingOrderQuery = z.infer<typeof adminBookingOrderQuerySchema>

export const adminBookingOfferAuditQuerySchema = z
  .object({
    entityType: z.enum(['concession_price', 'promotion_campaign']),
    entityId: uuidSchema,
  })
  .strict()
export type AdminBookingOfferAuditQuery = z.infer<typeof adminBookingOfferAuditQuerySchema>

/* ------------------------------------------------------------- records */

export const adminBookingConcessionRecordSchema = z
  .object({
    id: uuidSchema,
    code: offerCodeSchema,
    locale: localeSchema,
    version: z.number().int().positive(),
    label: z.string().min(1).max(160),
    amount: z.string().max(20),
    currency: currencySchema,
    validFrom: z.string(),
    validUntil: z.string().nullable(),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    status: adminOfferStatusSchema,
    isCurrent: z.boolean(),
    publishedAt: z.string().nullable(),
    archivedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminBookingConcessionRecord = z.infer<typeof adminBookingConcessionRecordSchema>

export const adminBookingPromotionRecordSchema = z
  .object({
    id: uuidSchema,
    version: z.number().int().positive(),
    label: z.string().min(1).max(120),
    locale: localeSchema,
    currency: currencySchema,
    discountType: z.enum(['fixed', 'basis_points']),
    discountValue: z.string().max(20),
    maximumDiscount: z.string().max(20),
    minimumTicketSubtotal: z.string().max(20),
    maximumRedemptions: z.number().int().positive(),
    maximumPerMember: z.number().int().positive(),
    reservationCount: z.number().int().nonnegative(),
    redemptionCount: z.number().int().nonnegative(),
    validFrom: z.string(),
    validUntil: z.string().nullable(),
    fundingOwner: z.string().max(160).nullable(),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    status: adminOfferStatusSchema,
    isCurrent: z.boolean(),
    publishedAt: z.string().nullable(),
    archivedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminBookingPromotionRecord = z.infer<typeof adminBookingPromotionRecordSchema>

export const adminBookingOrderSummarySchema = z
  .object({
    id: uuidSchema,
    sessionId: uuidSchema,
    status: adminBookingOrderStatusSchema,
    totalAmount: z.string().max(20),
    currency: currencySchema,
    ticketCount: z.number().int().nonnegative(),
    concessionCount: z.number().int().nonnegative(),
    discountAmount: z.string().max(20),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminBookingOrderSummary = z.infer<typeof adminBookingOrderSummarySchema>

export const adminBookingOfferAuditEventSchema = z
  .object({
    id: z.string().max(20),
    action: z.enum(['created', 'updated', 'deleted', 'published', 'archived', 'superseded']),
    fromStatus: adminOfferStatusSchema.nullable(),
    toStatus: adminOfferStatusSchema.nullable(),
    version: z.number().int().positive(),
    changedFields: z.array(z.string().max(80)).max(40),
    actorId: uuidSchema.nullable(),
    permission: z.string().max(80).nullable(),
    requestId: uuidSchema.nullable(),
    occurredAt: z.string(),
  })
  .strict()
export type AdminBookingOfferAuditEvent = z.infer<typeof adminBookingOfferAuditEventSchema>

const pageSchema = z
  .object({ limit: z.number().int().positive(), nextCursor: uuidSchema.nullable() })
  .strict()

export const adminBookingConcessionListResponseSchema = z
  .object({ data: z.array(adminBookingConcessionRecordSchema), page: pageSchema })
  .strict()
export const adminBookingConcessionResponseSchema = z
  .object({ data: adminBookingConcessionRecordSchema })
  .strict()
export const adminBookingPromotionListResponseSchema = z
  .object({ data: z.array(adminBookingPromotionRecordSchema), page: pageSchema })
  .strict()
export const adminBookingPromotionResponseSchema = z
  .object({ data: adminBookingPromotionRecordSchema })
  .strict()
export const adminBookingOrderListResponseSchema = z
  .object({ data: z.array(adminBookingOrderSummarySchema), page: pageSchema })
  .strict()
export const adminBookingOfferAuditResponseSchema = z
  .object({ data: z.array(adminBookingOfferAuditEventSchema) })
  .strict()
export const adminBookingOfferDeleteResponseSchema = z
  .object({ data: z.object({ id: uuidSchema, deleted: z.literal(true) }).strict() })
  .strict()

/* ------------------------------------------------------------- writes */

function windowValid(value: { validFrom: string; validUntil?: string | null | undefined }) {
  return !value.validUntil || Date.parse(value.validUntil) > Date.parse(value.validFrom)
}

const concessionTermsShape = {
  label: z.string().trim().min(1).max(160),
  amount: amountInputSchema,
  currency: currencySchema.default('VND'),
  validFrom: isoDateTimeSchema,
  validUntil: isoDateTimeSchema.nullable().optional(),
  sourceOwner: ownerTextSchema.default('CineVerse staff console'),
  sourceReference: referenceTextSchema.default('Admin console booking offers'),
}

export const adminBookingConcessionCreateSchema = z
  .object({ code: offerCodeSchema, locale: localeSchema.default('vi'), ...concessionTermsShape })
  .strict()
  .refine(windowValid, { message: 'validUntil must be after validFrom', path: ['validUntil'] })
export type AdminBookingConcessionCreate = z.infer<typeof adminBookingConcessionCreateSchema>

export const adminBookingConcessionUpdateSchema = z
  .object({ ...concessionTermsShape, expectedUpdatedAt: expectedUpdatedAtSchema })
  .strict()
  .refine(windowValid, { message: 'validUntil must be after validFrom', path: ['validUntil'] })
export type AdminBookingConcessionUpdate = z.infer<typeof adminBookingConcessionUpdateSchema>

/** Voucher code accepted once in plaintext; stored only as SHA-256 of the upper-cased code. */
export const adminBookingVoucherCodeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{3,39}$/)

const promotionTermsShape = {
  label: z.string().trim().min(1).max(120),
  currency: currencySchema.default('VND'),
  discountType: z.enum(['fixed', 'basis_points']),
  discountValue: positiveAmountInputSchema,
  maximumDiscount: positiveAmountInputSchema,
  minimumTicketSubtotal: amountInputSchema.default(0),
  maximumRedemptions: z.number().int().positive().max(10_000_000),
  maximumPerMember: z.number().int().positive().max(10_000_000),
  validFrom: isoDateTimeSchema,
  validUntil: isoDateTimeSchema.nullable().optional(),
  fundingOwner: ownerTextSchema,
  sourceOwner: ownerTextSchema.default('CineVerse staff console'),
  sourceReference: referenceTextSchema.default('Admin console booking offers'),
}

type PromotionTerms = {
  discountType: 'fixed' | 'basis_points'
  discountValue: number
  maximumDiscount: number
  maximumRedemptions: number
  maximumPerMember: number
  validFrom: string
  validUntil?: string | null | undefined
}

function promotionTermsIssues(value: PromotionTerms, context: z.RefinementCtx) {
  if (!windowValid(value)) {
    context.addIssue({
      code: 'custom',
      path: ['validUntil'],
      message: 'validUntil must be after validFrom',
    })
  }
  if (value.discountType === 'basis_points' && value.discountValue > 10_000) {
    context.addIssue({
      code: 'custom',
      path: ['discountValue'],
      message: 'At most 10000 basis points',
    })
  }
  if (value.discountType === 'fixed' && value.maximumDiscount < value.discountValue) {
    context.addIssue({
      code: 'custom',
      path: ['maximumDiscount'],
      message: 'Maximum discount must cover the fixed discount',
    })
  }
  if (value.maximumPerMember > value.maximumRedemptions) {
    context.addIssue({
      code: 'custom',
      path: ['maximumPerMember'],
      message: 'Per-member cap cannot exceed total redemptions',
    })
  }
}

export const adminBookingPromotionCreateSchema = z
  .object({
    code: adminBookingVoucherCodeSchema,
    locale: localeSchema.default('vi'),
    ...promotionTermsShape,
  })
  .strict()
  .superRefine(promotionTermsIssues)
export type AdminBookingPromotionCreate = z.infer<typeof adminBookingPromotionCreateSchema>

export const adminBookingPromotionUpdateSchema = z
  .object({
    ...promotionTermsShape,
    /** Optional replacement voucher code for a draft; omitted keeps the current code hash. */
    code: adminBookingVoucherCodeSchema.optional(),
    expectedUpdatedAt: expectedUpdatedAtSchema,
  })
  .strict()
  .superRefine(promotionTermsIssues)
export type AdminBookingPromotionUpdate = z.infer<typeof adminBookingPromotionUpdateSchema>

export const adminBookingOfferCommandSchema = z
  .object({
    action: z.enum(['publish', 'archive', 'revise']),
    expectedUpdatedAt: expectedUpdatedAtSchema,
  })
  .strict()
export type AdminBookingOfferCommand = z.infer<typeof adminBookingOfferCommandSchema>

export const adminBookingOfferDeleteSchema = z
  .object({ expectedUpdatedAt: expectedUpdatedAtSchema })
  .strict()
export type AdminBookingOfferDelete = z.infer<typeof adminBookingOfferDeleteSchema>

/* ------------------------------------------------------------- overview */

export const adminBookingOverviewSchema = z
  .object({
    generatedAt: z.string(),
    timezone: z.string().max(64),
    currency: currencySchema,
    orders: z
      .object({
        total: z.number().int().nonnegative(),
        today: z.number().int().nonnegative(),
        byStatus: z.record(adminBookingOrderStatusSchema, z.number().int().nonnegative()),
      })
      .strict(),
    revenue: z
      .object({
        last14Days: z.string().max(24),
        today: z.string().max(24),
      })
      .strict(),
    daily: z
      .array(
        z
          .object({
            date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            orders: z.number().int().nonnegative(),
            paidOrders: z.number().int().nonnegative(),
            revenue: z.string().max(24),
          })
          .strict(),
      )
      .max(31),
    concessions: z
      .object({
        active: z.number().int().nonnegative(),
        published: z.number().int().nonnegative(),
        draft: z.number().int().nonnegative(),
        archived: z.number().int().nonnegative(),
      })
      .strict(),
    promotions: z
      .object({
        active: z.number().int().nonnegative(),
        published: z.number().int().nonnegative(),
        draft: z.number().int().nonnegative(),
        archived: z.number().int().nonnegative(),
        usage: z
          .array(
            z
              .object({
                id: uuidSchema,
                label: z.string().max(120),
                reservationCount: z.number().int().nonnegative(),
                redemptionCount: z.number().int().nonnegative(),
                maximumRedemptions: z.number().int().positive(),
                usagePercent: z.number().nonnegative().max(100),
              })
              .strict(),
          )
          .max(20),
      })
      .strict(),
    seatHolds: z.object({ active: z.number().int().nonnegative() }).strict(),
  })
  .strict()
export type AdminBookingOverview = z.infer<typeof adminBookingOverviewSchema>
export const adminBookingOverviewResponseSchema = z
  .object({ data: adminBookingOverviewSchema })
  .strict()

/** Request-body shapes as sent by clients (before defaults/transforms are applied). */
export type AdminBookingConcessionCreateInput = z.input<typeof adminBookingConcessionCreateSchema>
export type AdminBookingConcessionUpdateInput = z.input<typeof adminBookingConcessionUpdateSchema>
export type AdminBookingPromotionCreateInput = z.input<typeof adminBookingPromotionCreateSchema>
export type AdminBookingPromotionUpdateInput = z.input<typeof adminBookingPromotionUpdateSchema>
