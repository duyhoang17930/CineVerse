import { z } from 'zod'

// Admin retail staff contracts. Owned by the retail admin workstream.
export const adminRetailContractsVersion = z.literal(1)

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const uuid = z.string().uuid()
const timestamp = z.string().min(1).max(64)
const moneyAmount = z.string().regex(/^\d{1,18}$/)
const currency = z.string().regex(/^[A-Z]{3}$/)
const pageSchema = z
  .object({ limit: z.number().int().positive(), nextCursor: z.string().nullable() })
  .strict()
const offsetCursor = z.string().regex(/^\d{1,6}$/)

export const adminRetailLowStockThreshold = 5

export const adminRetailCatalogStatusSchema = z.enum(['draft', 'published', 'archived'])
export type AdminRetailCatalogStatus = z.infer<typeof adminRetailCatalogStatusSchema>
export const adminRetailVariantStatusSchema = z.enum(['active', 'archived'])
export const adminRetailStockLevelSchema = z.enum(['in_stock', 'low_stock', 'out_of_stock'])
export type AdminRetailStockLevel = z.infer<typeof adminRetailStockLevelSchema>
export const adminRetailPriceStateSchema = z.enum([
  'draft',
  'scheduled',
  'current',
  'expired',
  'archived',
])
export type AdminRetailPriceState = z.infer<typeof adminRetailPriceStateSchema>
export const adminRetailMovementReasonSchema = z.enum([
  'restock',
  'return',
  'damage',
  'loss',
  'correction',
  'count',
])
export type AdminRetailMovementReason = z.infer<typeof adminRetailMovementReasonSchema>
export const adminRetailOrderStatusSchema = z.enum([
  'awaiting_payment',
  'cancelled',
  'expired',
  'paid',
  'fulfilled',
  'refund_pending',
  'refunded',
  'reconciliation',
])
export type AdminRetailOrderStatus = z.infer<typeof adminRetailOrderStatusSchema>

/* ----------------------------------------------------------------- queries */

export const adminRetailCatalogQuerySchema = z
  .object({
    status: adminRetailCatalogStatusSchema.optional(),
    q: z.string().trim().min(1).max(120).optional(),
    cursor: offsetCursor.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminRetailCatalogQuery = z.infer<typeof adminRetailCatalogQuerySchema>

export const adminRetailInventoryQuerySchema = z
  .object({
    stock: z.enum(['low', 'out', 'all']).default('low'),
    q: z.string().trim().min(1).max(120).optional(),
    cursor: offsetCursor.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminRetailInventoryQuery = z.infer<typeof adminRetailInventoryQuerySchema>

export const adminRetailOrdersQuerySchema = z
  .object({
    status: adminRetailOrderStatusSchema.optional(),
    cursor: offsetCursor.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminRetailOrdersQuery = z.infer<typeof adminRetailOrdersQuerySchema>

export const adminRetailHistoryQuerySchema = z
  .object({
    cursor: offsetCursor.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
export type AdminRetailHistoryQuery = z.infer<typeof adminRetailHistoryQuerySchema>

/** Product detail accepts either the product UUID or its slug. */
export const adminRetailProductRefSchema = z.union([uuid, z.string().regex(slugPattern).max(160)])

/* ------------------------------------------------------------------ inputs */

const expectedUpdatedAt = timestamp

export const adminRetailProductCreateSchema = z
  .object({
    slug: z.string().regex(slugPattern).max(160),
    title: z.string().trim().min(1).max(180),
    description: z.string().max(4_000).default(''),
    category: z.string().regex(slugPattern).max(80),
    sourceOwner: z.string().trim().min(1).max(160).optional(),
    sourceReference: z.string().trim().min(1).max(1_000).optional(),
  })
  .strict()
export type AdminRetailProductCreate = z.infer<typeof adminRetailProductCreateSchema>

/** Draft products accept every field; published products only title/description/category. */
export const adminRetailProductUpdateSchema = z
  .object({
    expectedUpdatedAt,
    slug: z.string().regex(slugPattern).max(160).optional(),
    title: z.string().trim().min(1).max(180).optional(),
    description: z.string().max(4_000).optional(),
    category: z.string().regex(slugPattern).max(80).optional(),
    sourceOwner: z.string().trim().min(1).max(160).optional(),
    sourceReference: z.string().trim().min(1).max(1_000).optional(),
  })
  .strict()
export type AdminRetailProductUpdate = z.infer<typeof adminRetailProductUpdateSchema>

export const adminRetailProductCommandSchema = z
  .object({ action: z.enum(['publish', 'archive']), expectedUpdatedAt })
  .strict()
export type AdminRetailProductCommand = z.infer<typeof adminRetailProductCommandSchema>

export const adminRetailProductDeleteSchema = z.object({ expectedUpdatedAt }).strict()
export type AdminRetailProductDelete = z.infer<typeof adminRetailProductDeleteSchema>

export const adminRetailVariantCreateSchema = z
  .object({
    sku: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/),
    label: z.string().trim().min(1).max(120),
  })
  .strict()
export type AdminRetailVariantCreate = z.infer<typeof adminRetailVariantCreateSchema>

export const adminRetailVariantUpdateSchema = z
  .object({
    sku: z
      .string()
      .regex(/^[A-Za-z0-9._-]{1,80}$/)
      .optional(),
    label: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .refine((value) => value.sku !== undefined || value.label !== undefined, {
    message: 'Nothing to change',
  })
export type AdminRetailVariantUpdate = z.infer<typeof adminRetailVariantUpdateSchema>

export const adminRetailVariantArchiveSchema = z.object({}).strict()

export const adminRetailPriceCreateSchema = z
  .object({
    amount: z.union([z.number().int().positive().max(1_000_000_000_000), moneyAmount]),
    currency: currency.default('VND'),
    validFrom: z.string().datetime({ offset: true }).optional(),
  })
  .strict()
export type AdminRetailPriceCreate = z.infer<typeof adminRetailPriceCreateSchema>

export const adminRetailStockAdjustmentSchema = z
  .object({
    delta: z
      .number()
      .int()
      .min(-100_000)
      .max(100_000)
      .refine((value) => value !== 0, 'Delta must not be zero'),
    reasonCode: adminRetailMovementReasonSchema,
    note: z.string().trim().max(500).optional(),
    expectedAvailable: z.number().int().nonnegative().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (['restock', 'return'].includes(value.reasonCode) && value.delta < 0) {
      context.addIssue({ code: 'custom', path: ['delta'], message: 'Must be positive' })
    }
    if (['damage', 'loss'].includes(value.reasonCode) && value.delta > 0) {
      context.addIssue({ code: 'custom', path: ['delta'], message: 'Must be negative' })
    }
    if (value.reasonCode === 'correction' && !value.note) {
      context.addIssue({ code: 'custom', path: ['note'], message: 'A note is required' })
    }
  })
export type AdminRetailStockAdjustment = z.infer<typeof adminRetailStockAdjustmentSchema>

/* --------------------------------------------------------------- resources */

export const adminRetailPriceVersionSchema = z
  .object({
    id: uuid,
    variantId: uuid,
    version: z.number().int().positive(),
    amount: moneyAmount,
    currency,
    validFrom: timestamp,
    validUntil: timestamp.nullable(),
    status: adminRetailCatalogStatusSchema,
    state: adminRetailPriceStateSchema,
    publishedAt: timestamp.nullable(),
    createdAt: timestamp,
    sourceOwner: z.string().max(160),
    sourceReference: z.string().max(1_000),
  })
  .strict()
export type AdminRetailPriceVersion = z.infer<typeof adminRetailPriceVersionSchema>

export const adminRetailInventorySnapshotSchema = z
  .object({
    availableQuantity: z.number().int().nonnegative(),
    reservedQuantity: z.number().int().nonnegative(),
    soldQuantity: z.number().int().nonnegative(),
    updatedAt: timestamp,
  })
  .strict()

export const adminRetailCatalogVariantSchema = z
  .object({
    id: uuid,
    productId: uuid,
    sku: z.string().min(1).max(80),
    label: z.string().min(1).max(120),
    status: adminRetailVariantStatusSchema,
    createdAt: timestamp,
    currentPrice: adminRetailPriceVersionSchema.nullable(),
    pendingPrice: adminRetailPriceVersionSchema.nullable(),
    inventory: adminRetailInventorySnapshotSchema.nullable(),
    stockLevel: adminRetailStockLevelSchema,
    awaitingPaymentQuantity: z.number().int().nonnegative(),
  })
  .strict()
export type AdminRetailCatalogVariant = z.infer<typeof adminRetailCatalogVariantSchema>

export const adminRetailAuditEventSchema = z
  .object({
    id: z.string().regex(/^\d+$/),
    entityType: z.enum(['product', 'variant', 'price', 'image']),
    entityId: uuid,
    action: z.enum(['created', 'updated', 'published', 'archived', 'removed', 'deleted']),
    fromStatus: z.string().max(40).nullable(),
    toStatus: z.string().max(40).nullable(),
    changedFields: z.array(z.string().max(80)).max(40),
    actorId: uuid.nullable(),
    permission: z.string().max(80).nullable(),
    requestId: uuid.nullable(),
    occurredAt: timestamp,
  })
  .strict()
export type AdminRetailAuditEvent = z.infer<typeof adminRetailAuditEventSchema>

export const adminRetailImageContentTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const
export const adminRetailImageMaxBytes = 5 * 1024 * 1024

export const adminRetailProductImageSchema = z
  .object({
    id: uuid,
    productId: uuid,
    url: z.string().max(2_000).nullable(),
    altText: z.string().min(1).max(300),
    position: z.number().int().nonnegative(),
    isPrimary: z.boolean(),
    contentType: z.enum(adminRetailImageContentTypes),
    byteSize: z.number().int().positive(),
    rightsOwner: z.string().max(160),
    rightsReference: z.string().max(500),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .strict()
export type AdminRetailProductImage = z.infer<typeof adminRetailProductImageSchema>

/** Upload metadata, sent as JSON in the `X-Retail-Image-Metadata` header with the raw bytes. */
export const adminRetailImageUploadMetadataSchema = z
  .object({
    altText: z.string().trim().min(1).max(300),
    rightsOwner: z.string().trim().min(1).max(160),
    rightsReference: z.string().trim().min(1).max(500),
  })
  .strict()
export type AdminRetailImageUploadMetadata = z.infer<typeof adminRetailImageUploadMetadataSchema>

export const adminRetailImageUpdateSchema = z
  .object({
    altText: z.string().trim().min(1).max(300).optional(),
    position: z.number().int().min(0).max(999).optional(),
    rightsOwner: z.string().trim().min(1).max(160).optional(),
    rightsReference: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Nothing to change',
  })
export type AdminRetailImageUpdate = z.infer<typeof adminRetailImageUpdateSchema>
export const adminRetailImageRemoveSchema = z.object({}).strict()

export const adminRetailCatalogProductSummarySchema = z
  .object({
    id: uuid,
    slug: z.string().regex(slugPattern).max(500),
    title: z.string().min(1).max(180),
    category: z.string().max(500),
    status: adminRetailCatalogStatusSchema,
    publishedAt: timestamp.nullable(),
    createdAt: timestamp,
    updatedAt: timestamp,
    activeVariantCount: z.number().int().nonnegative(),
    availableQuantity: z.number().int().nonnegative(),
    reservedQuantity: z.number().int().nonnegative(),
    soldQuantity: z.number().int().nonnegative(),
    lowStockVariants: z.number().int().nonnegative(),
    outOfStockVariants: z.number().int().nonnegative(),
    minPrice: z.object({ amount: moneyAmount, currency }).strict().nullable(),
    thumbnailUrl: z.string().max(2_000).nullable(),
  })
  .strict()
export type AdminRetailCatalogProductSummary = z.infer<
  typeof adminRetailCatalogProductSummarySchema
>

export const adminRetailCatalogProductDetailSchema = z
  .object({
    id: uuid,
    slug: z.string().regex(slugPattern).max(500),
    title: z.string().min(1).max(180),
    description: z.string().max(4_000),
    category: z.string().max(500),
    status: adminRetailCatalogStatusSchema,
    sourceOwner: z.string().max(160),
    sourceReference: z.string().max(1_000),
    hasImage: z.boolean(),
    publishedAt: timestamp.nullable(),
    createdAt: timestamp,
    updatedAt: timestamp,
    variants: z.array(adminRetailCatalogVariantSchema).max(200),
    reservedQuantity: z.number().int().nonnegative(),
    awaitingPaymentOrders: z.number().int().nonnegative(),
    canDelete: z.boolean(),
    images: z.array(adminRetailProductImageSchema).max(50),
    audit: z.array(adminRetailAuditEventSchema).max(50),
  })
  .strict()
export type AdminRetailCatalogProductDetail = z.infer<typeof adminRetailCatalogProductDetailSchema>

export const adminRetailInventoryMovementSchema = z
  .object({
    id: uuid,
    variantId: uuid,
    delta: z.number().int(),
    availableBefore: z.number().int().nonnegative(),
    availableAfter: z.number().int().nonnegative(),
    reservedQuantity: z.number().int().nonnegative(),
    reasonCode: adminRetailMovementReasonSchema,
    note: z.string().max(500).nullable(),
    actorId: uuid,
    requestId: uuid,
    createdAt: timestamp,
  })
  .strict()
export type AdminRetailInventoryMovement = z.infer<typeof adminRetailInventoryMovementSchema>

export const adminRetailInventoryRowSchema = z
  .object({
    variantId: uuid,
    sku: z.string().max(80),
    label: z.string().max(120),
    variantStatus: adminRetailVariantStatusSchema,
    productId: uuid,
    productSlug: z.string().max(500),
    productTitle: z.string().max(180),
    productStatus: adminRetailCatalogStatusSchema,
    availableQuantity: z.number().int().nonnegative(),
    reservedQuantity: z.number().int().nonnegative(),
    soldQuantity: z.number().int().nonnegative(),
    stockLevel: adminRetailStockLevelSchema,
    updatedAt: timestamp,
  })
  .strict()
export type AdminRetailInventoryRow = z.infer<typeof adminRetailInventoryRowSchema>

export const adminRetailOrderLineSchema = z
  .object({
    id: uuid,
    sku: z.string().max(80),
    productSlug: z.string().max(500),
    productTitle: z.string().max(180),
    variantLabel: z.string().max(120),
    priceVersion: z.number().int().positive(),
    quantity: z.number().int().positive(),
    unitAmount: moneyAmount,
    totalAmount: moneyAmount,
    currency,
  })
  .strict()

/** Order monitoring view: no owner, cart, or payment identifiers. */
export const adminRetailOrderSchema = z
  .object({
    id: uuid,
    status: adminRetailOrderStatusSchema,
    totalAmount: moneyAmount,
    currency,
    lineCount: z.number().int().nonnegative(),
    itemCount: z.number().int().nonnegative(),
    createdAt: timestamp,
    updatedAt: timestamp,
    expiresAt: timestamp,
    lines: z.array(adminRetailOrderLineSchema).max(50),
  })
  .strict()
export type AdminRetailOrder = z.infer<typeof adminRetailOrderSchema>

export const adminRetailOverviewSchema = z
  .object({
    generatedAt: timestamp,
    lowStockThreshold: z.number().int().nonnegative(),
    products: z
      .object({
        draft: z.number().int().nonnegative(),
        published: z.number().int().nonnegative(),
        archived: z.number().int().nonnegative(),
        total: z.number().int().nonnegative(),
      })
      .strict(),
    variants: z
      .object({
        active: z.number().int().nonnegative(),
        archived: z.number().int().nonnegative(),
        total: z.number().int().nonnegative(),
      })
      .strict(),
    units: z
      .object({
        available: z.number().int().nonnegative(),
        reserved: z.number().int().nonnegative(),
        sold: z.number().int().nonnegative(),
      })
      .strict(),
    stock: z
      .object({
        lowStockVariants: z.number().int().nonnegative(),
        outOfStockVariants: z.number().int().nonnegative(),
        lowStock: z
          .array(
            z
              .object({
                variantId: uuid,
                productId: uuid,
                productSlug: z.string().max(500),
                productTitle: z.string().max(180),
                sku: z.string().max(80),
                label: z.string().max(120),
                availableQuantity: z.number().int().nonnegative(),
                reservedQuantity: z.number().int().nonnegative(),
              })
              .strict(),
          )
          .max(10),
      })
      .strict(),
    orders: z
      .object({
        total: z.number().int().nonnegative(),
        byStatus: z.record(adminRetailOrderStatusSchema, z.number().int().nonnegative()),
      })
      .strict(),
    revenue: z
      .object({
        currency,
        total: moneyAmount,
        days: z
          .array(
            z
              .object({
                date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                amount: moneyAmount,
                orders: z.number().int().nonnegative(),
              })
              .strict(),
          )
          .max(31),
      })
      .strict(),
  })
  .strict()
export type AdminRetailOverview = z.infer<typeof adminRetailOverviewSchema>

/* ---------------------------------------------------------------- envelopes */

export const adminRetailCatalogListResponseSchema = z
  .object({ data: z.array(adminRetailCatalogProductSummarySchema).max(50), page: pageSchema })
  .strict()
export const adminRetailCatalogDetailResponseSchema = z
  .object({ data: adminRetailCatalogProductDetailSchema })
  .strict()
export const adminRetailProductDeleteResponseSchema = z
  .object({ data: z.object({ id: uuid, deleted: z.literal(true) }).strict() })
  .strict()
export const adminRetailImageResponseSchema = z
  .object({ data: adminRetailProductImageSchema })
  .strict()
export const adminRetailVariantResponseSchema = z
  .object({ data: adminRetailCatalogVariantSchema })
  .strict()
export const adminRetailPriceListResponseSchema = z
  .object({ data: z.array(adminRetailPriceVersionSchema).max(100), page: pageSchema })
  .strict()
export const adminRetailPriceResponseSchema = z
  .object({ data: adminRetailPriceVersionSchema })
  .strict()
export const adminRetailMovementListResponseSchema = z
  .object({ data: z.array(adminRetailInventoryMovementSchema).max(100), page: pageSchema })
  .strict()
export const adminRetailStockAdjustmentResponseSchema = z
  .object({
    data: z
      .object({
        movement: adminRetailInventoryMovementSchema,
        inventory: adminRetailInventorySnapshotSchema,
        stockLevel: adminRetailStockLevelSchema,
      })
      .strict(),
  })
  .strict()
export type AdminRetailStockAdjustmentResult = z.infer<
  typeof adminRetailStockAdjustmentResponseSchema
>['data']
export const adminRetailInventoryListResponseSchema = z
  .object({ data: z.array(adminRetailInventoryRowSchema).max(50), page: pageSchema })
  .strict()
export const adminRetailOrderListResponseSchema = z
  .object({ data: z.array(adminRetailOrderSchema).max(50), page: pageSchema })
  .strict()
export const adminRetailOrderResponseSchema = z.object({ data: adminRetailOrderSchema }).strict()
export const adminRetailOverviewResponseSchema = z
  .object({ data: adminRetailOverviewSchema })
  .strict()
export type AdminRetailOverviewResponse = z.infer<typeof adminRetailOverviewResponseSchema>
export type AdminRetailPage = z.infer<typeof pageSchema>
