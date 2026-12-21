import { z } from 'zod'

export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase())
export const passwordSchema = z.string().min(12).max(128)

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: z.string().trim().min(1).max(80).optional(),
  })
  .strict()

export const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1).max(128) })
  .strict()
export const recoverySchema = z.object({ email: emailSchema }).strict()

export const verifySchema = z
  .object({
    tokenHash: z.string().min(16).max(2048),
    type: z.enum(['signup', 'email', 'recovery']),
  })
  .strict()

export const passwordUpdateSchema = z.object({ password: passwordSchema }).strict()
export const profileUpdateSchema = z
  .object({ displayName: z.string().trim().min(1).max(80) })
  .strict()

export const consentSchema = z
  .object({
    purpose: z.enum(['terms', 'privacy', 'marketing']),
    policyVersion: z.string().trim().min(1).max(80),
    accepted: z.boolean(),
  })
  .strict()

export const adminPermissionSchema = z.enum([
  'support.cases.read',
  'support.cases.manage',
  'support.cases.notes',
  'support.cases.contact_reveal',
  'catalog.content.read',
  'catalog.content.edit',
  'catalog.content.review',
  'catalog.content.publish',
  'catalog.content.archive',
  'catalog.media.upload',
  'catalog.media.rights',
  'cinema.venues.read',
  'cinema.venues.manage',
  'cinema.layouts.manage',
  'cinema.sessions.read',
  'cinema.sessions.manage',
  'cinema.pricing.read',
  'cinema.pricing.manage',
  'cinema.pricing.publish',
  'booking.inventory.manage',
  'booking.offers.read',
  'booking.offers.manage',
  'booking.offers.publish',
  'booking.orders.cancel',
  'retail.catalog.read',
  'retail.products.edit',
  'retail.products.publish',
  'retail.inventory.adjust',
  'retail.orders.fulfill',
  'payments.reconciliation.read',
])
export type AdminPermission = z.infer<typeof adminPermissionSchema>

const catalogSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120)
const catalogLocaleSchema = z
  .string()
  .regex(/^[a-z]{2}(?:-[A-Z]{2})?$/)
  .default('vi')
const catalogCursorSchema = z.string().min(1).max(512).optional()

export const catalogListQuerySchema = z
  .object({
    locale: catalogLocaleSchema,
    genre: catalogSlugSchema.optional(),
    ageRating: z.enum(['P', 'K', 'T13', 'T16', 'T18']).optional(),
    releaseStatus: z.enum(['now_showing', 'coming_soon', 'ended']).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: catalogCursorSchema,
    includeCredits: z.preprocess(
      (value) => value === 'true' ? true : value === 'false' ? false : value,
      z.boolean().default(false),
    ),
  })
  .strict()

export const catalogSearchQuerySchema = z
  .object({
    locale: catalogLocaleSchema,
    q: z.string().trim().min(2).max(100),
    genre: catalogSlugSchema.optional(),
    ageRating: z.enum(['P', 'K', 'T13', 'T16', 'T18']).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: catalogCursorSchema,
  })
  .strict()

export const catalogContentListQuerySchema = z
  .object({
    kind: z.enum(['article', 'policy', 'faq', 'service']),
    locale: catalogLocaleSchema,
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: catalogCursorSchema,
    includeBody: z.preprocess(
      (value) => value === 'true' ? true : value === 'false' ? false : value,
      z.boolean().default(false),
    ),
  })
  .strict()

export const adminCatalogMovieStatusSchema = z.enum([
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
])
export type AdminCatalogMovieStatus = z.infer<typeof adminCatalogMovieStatusSchema>
export const adminCinemaVenuesQuerySchema = z
  .object({
    citySlug: catalogSlugSchema.optional(),
    status: adminCatalogMovieStatusSchema.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminCinemaVenuesQuery = z.infer<typeof adminCinemaVenuesQuerySchema>
export const adminCinemaVenueSummarySchema = z
  .object({
    id: z.string().uuid(),
    slug: catalogSlugSchema,
    name: z.string().min(1).max(180),
    citySlug: catalogSlugSchema,
    cityName: z.string().min(1).max(120),
    status: adminCatalogMovieStatusSchema,
    updatedAt: z.string(),
  })
  .strict()
export type AdminCinemaVenueSummary = z.infer<typeof adminCinemaVenueSummarySchema>
export const adminCinemaVenueDetailSchema = adminCinemaVenueSummarySchema
  .extend({
    address: z.string().min(1).max(500),
    phone: z.string().max(40).nullable(),
    websiteUrl: z.string().max(1000).nullable(),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    publishedAt: z.string().nullable(),
    createdAt: z.string(),
    city: z
      .object({
        timezone: z.string().min(1).max(80),
        countryCode: z.string().length(2),
        status: adminCatalogMovieStatusSchema,
      })
      .strict(),
    contacts: z
      .array(
        z
          .object({
            kind: z.enum(['phone', 'website', 'map']),
            label: z.string().min(1).max(100),
            value: z.string().min(1).max(1000),
          })
          .strict(),
      )
      .max(100),
    facilities: z
      .array(z.object({ slug: catalogSlugSchema, name: z.string().min(1).max(120) }).strict())
      .max(200),
    auditoriums: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            code: z.string().min(1).max(50),
            name: z.string().min(1).max(120),
            status: adminCatalogMovieStatusSchema,
            sourceOwner: z.string().max(160).nullable(),
            sourceReference: z.string().max(1_000).nullable(),
            publishedAt: z.string().nullable(),
            layouts: z
              .array(
                z
                  .object({
                    version: z.number().int().positive(),
                    status: adminCatalogMovieStatusSchema,
                    seatCount: z.number().int().min(1).max(5000),
                    sourceOwner: z.string().max(160).nullable(),
                    sourceReference: z.string().max(1_000).nullable(),
                    publishedAt: z.string().nullable(),
                    createdAt: z.string(),
                  })
                  .strict(),
              )
              .max(100),
          })
          .strict(),
      )
      .max(200),
  })
  .strict()
export type AdminCinemaVenueDetail = z.infer<typeof adminCinemaVenueDetailSchema>
export const adminCinemaScheduleQuerySchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    citySlug: catalogSlugSchema.optional(),
    venueSlug: catalogSlugSchema.optional(),
    movieSlug: catalogSlugSchema.optional(),
    status: adminCatalogMovieStatusSchema.optional(),
    salesState: z.enum(['open', 'closed', 'cancelled']).optional(),
    cursor: z.string().max(512).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminCinemaScheduleQuery = z.infer<typeof adminCinemaScheduleQuerySchema>
export const adminCinemaScheduleSummarySchema = z
  .object({
    id: z.string().uuid(),
    version: z.number().int().positive(),
    movieSlug: catalogSlugSchema,
    venueSlug: catalogSlugSchema,
    venueName: z.string().min(1).max(180),
    citySlug: catalogSlugSchema,
    cityName: z.string().min(1).max(120),
    timezone: z.string().min(1).max(80),
    auditoriumId: z.string().uuid(),
    auditoriumCode: z.string().min(1).max(50),
    formatSlug: catalogSlugSchema,
    layoutVersion: z.number().int().positive(),
    startsAt: z.string(),
    endsAt: z.string(),
    status: adminCatalogMovieStatusSchema,
    salesState: z.enum(['open', 'closed', 'cancelled']),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    publishedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminCinemaScheduleSummary = z.infer<typeof adminCinemaScheduleSummarySchema>
export const adminCinemaPricingQuerySchema = z
  .object({
    venueSlug: catalogSlugSchema.optional(),
    status: adminCatalogMovieStatusSchema.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminCinemaPricingQuery = z.infer<typeof adminCinemaPricingQuerySchema>
export const adminCinemaPricingSummarySchema = z
  .object({
    id: z.string().uuid(),
    version: z.number().int().positive(),
    venueSlug: catalogSlugSchema,
    venueName: z.string().min(1).max(180),
    ticketClassSlug: catalogSlugSchema,
    ticketClassLabel: z.string().min(1).max(120),
    formatSlug: catalogSlugSchema.nullable(),
    dayOfWeek: z.number().int().min(0).max(6),
    startsLocalTime: z.string(),
    endsLocalTime: z.string(),
    validFrom: z.string(),
    validUntil: z.string().nullable(),
    priority: z.number().int(),
    amount: z.string(),
    feeAmount: z.string(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    status: adminCatalogMovieStatusSchema,
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    publishedAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .strict()
export type AdminCinemaPricingSummary = z.infer<typeof adminCinemaPricingSummarySchema>
export const adminBookingOfferQuerySchema = z
  .object({
    locale: catalogLocaleSchema,
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminBookingOfferQuery = z.infer<typeof adminBookingOfferQuerySchema>
export const adminBookingConcessionSchema = z
  .object({
    id: z.string().uuid(),
    code: catalogSlugSchema,
    locale: catalogLocaleSchema,
    version: z.number().int().positive(),
    label: z.string().min(1).max(160),
    amount: z.string().max(20),
    currency: z.string().regex(/^[A-Z]{3}$/),
    validFrom: z.string(),
    validUntil: z.string().nullable(),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    publishedAt: z.string(),
  })
  .strict()
export type AdminBookingConcession = z.infer<typeof adminBookingConcessionSchema>
export const adminBookingPromotionSchema = z
  .object({
    id: z.string().uuid(),
    version: z.number().int().positive(),
    label: z.string().min(1).max(120),
    locale: catalogLocaleSchema,
    currency: z.string().regex(/^[A-Z]{3}$/),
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
    publishedAt: z.string(),
  })
  .strict()
export type AdminBookingPromotion = z.infer<typeof adminBookingPromotionSchema>
export const adminRetailProductsQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120).optional(),
    cursor: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(500)
      .optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminRetailProductsQuery = z.infer<typeof adminRetailProductsQuerySchema>
export const adminRetailProductSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(500)
export const adminRetailProductVariantSchema = z
  .object({
    id: z.string().uuid(),
    sku: z.string().min(1).max(80),
    label: z.string().min(1).max(120),
    status: z.enum(['active', 'archived']),
    price: z
      .object({
        amount: z.string().max(20),
        currency: z.string().regex(/^[A-Z]{3}$/),
        version: z.number().int().positive(),
        validFrom: z.string(),
        validUntil: z.string().nullable(),
        sourceOwner: z.string().max(160),
        sourceReference: z.string().max(1_000),
      })
      .strict()
      .nullable(),
    inventory: z
      .object({
        availableQuantity: z.number().int().nonnegative(),
        reservedQuantity: z.number().int().nonnegative(),
        soldQuantity: z.number().int().nonnegative(),
        sourceOwner: z.string().max(160),
        sourceReference: z.string().max(1_000),
        updatedAt: z.string(),
      })
      .strict()
      .nullable(),
  })
  .strict()
export type AdminRetailProductVariant = z.infer<typeof adminRetailProductVariantSchema>
export const adminRetailProductStatusSchema = z.enum(['draft', 'published', 'archived'])
export type AdminRetailProductStatus = z.infer<typeof adminRetailProductStatusSchema>
export const adminRetailProductSchema = z
  .object({
    id: z.string().uuid(),
    slug: adminRetailProductSlugSchema,
    title: z.string().min(1).max(180),
    description: z.string().max(4_000),
    category: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(500),
    status: adminRetailProductStatusSchema,
    sourceOwner: z.string().min(1).max(160),
    sourceReference: z.string().min(1).max(1_000),
    publishedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
    variants: z.array(adminRetailProductVariantSchema).max(100),
    variantCount: z.number().int().nonnegative(),
    variantsTruncated: z.boolean(),
  })
  .strict()
export type AdminRetailProduct = z.infer<typeof adminRetailProductSchema>
export const adminPaymentAttemptStatusSchema = z.enum([
  'provider_unconfigured',
  'pending',
  'succeeded',
  'failed',
  'cancelled',
  'late_success',
  'refund_pending',
  'refunded',
  'reconciliation_required',
])
export type AdminPaymentAttemptStatus = z.infer<typeof adminPaymentAttemptStatusSchema>
export const adminPaymentAttemptsQuerySchema = z
  .object({
    status: adminPaymentAttemptStatusSchema.optional(),
    cursor: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,200}$/)
      .optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminPaymentAttemptsQuery = z.infer<typeof adminPaymentAttemptsQuerySchema>
export const adminPaymentAttemptSchema = z
  .object({
    id: z.string().uuid(),
    attemptNumber: z.number().int().positive(),
    amount: z.string().max(20),
    currency: z.string().regex(/^[A-Z]{3}$/),
    status: adminPaymentAttemptStatusSchema,
    createdAt: z.string(),
    updatedAt: z.string(),
    expiresAt: z.string().nullable(),
  })
  .strict()
export type AdminPaymentAttempt = z.infer<typeof adminPaymentAttemptSchema>
export const adminCatalogMoviesQuerySchema = z
  .object({
    locale: catalogLocaleSchema,
    status: adminCatalogMovieStatusSchema.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminCatalogMoviesQuery = z.infer<typeof adminCatalogMoviesQuerySchema>
export const adminCatalogContentKindSchema = z.enum(['article', 'policy', 'faq', 'service'])
export type AdminCatalogContentKind = z.infer<typeof adminCatalogContentKindSchema>
export const adminCatalogContentQuerySchema = z
  .object({
    kind: adminCatalogContentKindSchema,
    locale: catalogLocaleSchema,
    status: adminCatalogMovieStatusSchema.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
export type AdminCatalogContentQuery = z.infer<typeof adminCatalogContentQuerySchema>
export const adminCatalogContentSummarySchema = z
  .object({
    id: z.string().uuid(),
    kind: adminCatalogContentKindSchema,
    slug: catalogSlugSchema,
    locale: catalogLocaleSchema,
    version: z.number().int().positive(),
    title: z.string().min(1).max(240),
    summary: z.string().max(2_000).nullable(),
    category: z.string().max(120).nullable(),
    status: adminCatalogMovieStatusSchema,
    effectiveAt: z.string().nullable(),
    publishedAt: z.string().nullable(),
    updatedAt: z.string(),
  })
  .strict()
export type AdminCatalogContentSummary = z.infer<typeof adminCatalogContentSummarySchema>
export const adminCatalogContentDetailSchema = adminCatalogContentSummarySchema
  .extend({
    bodyMarkdown: z.string().max(100_000),
    sourceOwner: z.string().max(160).nullable(),
    sourceReference: z.string().max(1_000).nullable(),
    validUntil: z.string().nullable(),
    createdAt: z.string(),
    versionHistory: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            version: z.number().int().positive(),
            status: adminCatalogMovieStatusSchema,
            updatedAt: z.string(),
            publishedAt: z.string().nullable(),
          })
          .strict(),
      )
      .max(50),
    artworks: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            variant: z.enum(['poster', 'landscape', 'hero', 'cover', 'inline']),
            altText: z.string().min(1).max(300),
            mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
            width: z.number().int().positive().nullable(),
            height: z.number().int().positive().nullable(),
            rightsStatus: z.enum(['unverified', 'approved', 'rejected', 'expired']),
            rightsOwner: z.string().max(200).nullable(),
            licenseReference: z.string().max(500).nullable(),
            rightsStart: z.string().nullable(),
            rightsEnd: z.string().nullable(),
            updatedAt: z.string(),
            previewUrl: z.string().url().nullable().optional(),
          })
          .strict(),
      )
      .max(100),
  })
  .strict()
export type AdminCatalogContentDetail = z.infer<typeof adminCatalogContentDetailSchema>
export const adminCatalogMovieSummarySchema = z
  .object({
    id: z.string().uuid(),
    slug: catalogSlugSchema,
    locale: catalogLocaleSchema,
    version: z.number().int().positive(),
    title: z.string().min(1).max(240),
    releaseDate: z.string().nullable(),
    releaseStatus: z.enum(['now_showing', 'coming_soon', 'ended']),
    status: adminCatalogMovieStatusSchema,
    updatedAt: z.string(),
  })
  .strict()
export type AdminCatalogMovieSummary = z.infer<typeof adminCatalogMovieSummarySchema>
export const adminCatalogMovieDetailSchema = adminCatalogMovieSummarySchema
  .extend({
    synopsis: z.string().nullable(),
    durationMinutes: z.number().int().nullable(),
    ageRating: z.enum(['P', 'K', 'T13', 'T16', 'T18']).nullable(),
    score: z.number().nullable(),
    scoreSource: z.string().nullable(),
    sourceOwner: z.string().nullable(),
    sourceReference: z.string().nullable(),
    publishedAt: z.string().nullable(),
    createdAt: z.string(),
    versionHistory: z
      .array(
        z
          .object({
            id: z.string().uuid(),
            version: z.number().int().positive(),
            status: adminCatalogMovieStatusSchema,
            updatedAt: z.string(),
            publishedAt: z.string().nullable(),
          })
          .strict(),
      )
      .max(50),
    genres: z.array(
      z
        .object({
          slug: catalogSlugSchema,
          name: z.string(),
          status: z.enum(['draft', 'published', 'archived']),
        })
        .strict(),
    ),
    credits: z.array(
      z
        .object({
          displayName: z.string(),
          role: z.enum(['cast', 'director', 'writer', 'producer', 'composer']),
          characterName: z.string().nullable(),
        })
        .strict(),
    ),
    artworks: z.array(
      z
        .object({
          assetId: z.string().uuid(),
          variant: z.enum(['poster', 'landscape', 'hero']),
          altText: z.string().min(1).max(300),
          mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
          width: z.number().int().positive().nullable(),
          height: z.number().int().positive().nullable(),
          rightsStatus: z.enum(['unverified', 'approved', 'rejected', 'expired']),
          rightsOwner: z.string().max(200).nullable(),
          licenseReference: z.string().max(500).nullable(),
          rightsStart: z.string().nullable(),
          rightsEnd: z.string().nullable(),
          updatedAt: z.string(),
          previewUrl: z.string().url().nullable().optional(),
        })
        .strict(),
    ),
  })
  .strict()
export type AdminCatalogMovieDetail = z.infer<typeof adminCatalogMovieDetailSchema>

const catalogMovieDraftFieldsSchema = z
  .object({
    slug: catalogSlugSchema,
    locale: catalogLocaleSchema,
    title: z.string().trim().min(1).max(240),
    synopsis: z.string().trim().max(12_000).nullable(),
    releaseDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    durationMinutes: z.number().int().min(1).max(600).nullable(),
    ageRating: z.enum(['P', 'K', 'T13', 'T16', 'T18']).nullable(),
    score: z.number().min(0).max(10).nullable(),
    scoreSource: z.string().trim().max(300).nullable(),
    releaseStatus: z.enum(['now_showing', 'coming_soon', 'ended']),
    sourceOwner: z.string().trim().max(160).nullable(),
    sourceReference: z.string().trim().max(1_000).nullable(),
    genreSlugs: z
      .array(catalogSlugSchema)
      .max(30)
      .refine((items) => new Set(items).size === items.length),
    credits: z
      .array(
        z
          .object({
            displayName: z.string().trim().min(1).max(160),
            role: z.enum(['cast', 'director', 'writer', 'producer', 'composer']),
            characterName: z.string().trim().max(160).nullable(),
          })
          .strict(),
      )
      .max(100),
  })
  .strict()
function validateCatalogMovieDraft(
  input: z.infer<typeof catalogMovieDraftFieldsSchema>,
  context: z.RefinementCtx,
): void {
  if (input.score !== null && !input.scoreSource?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['scoreSource'],
      message: 'A score source is required when a score is set.',
    })
  }
  if (input.releaseDate) {
    const date = new Date(`${input.releaseDate}T00:00:00.000Z`)
    if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== input.releaseDate) {
      context.addIssue({
        code: 'custom',
        path: ['releaseDate'],
        message: 'Enter a valid release date.',
      })
    }
  }
}

export const adminCatalogMovieDraftCreateSchema =
  catalogMovieDraftFieldsSchema.superRefine(validateCatalogMovieDraft)
export const adminCatalogMovieDraftUpdateSchema = catalogMovieDraftFieldsSchema
  .extend({ expectedUpdatedAt: z.string().min(1).max(80) })
  .strict()
  .superRefine(validateCatalogMovieDraft)
export type AdminCatalogMovieDraftInput = z.infer<typeof catalogMovieDraftFieldsSchema>
export type AdminCatalogMovieDraftUpdate = z.infer<typeof adminCatalogMovieDraftUpdateSchema>

const catalogContentDraftFieldsSchema = z
  .object({
    kind: adminCatalogContentKindSchema,
    slug: catalogSlugSchema,
    locale: catalogLocaleSchema,
    title: z.string().trim().min(1).max(240),
    summary: z.string().trim().max(2_000).nullable(),
    bodyMarkdown: z.string().max(100_000),
    category: z.string().trim().max(120).nullable(),
    sourceOwner: z.string().trim().max(160).nullable(),
    sourceReference: z.string().trim().max(1_000).nullable(),
    effectiveAt: z.string().datetime({ offset: true }).nullable(),
    validUntil: z.string().datetime({ offset: true }).nullable(),
  })
  .strict()
function validateCatalogContentDraft(
  input: z.infer<typeof catalogContentDraftFieldsSchema>,
  context: z.RefinementCtx,
): void {
  if (input.kind !== 'policy' && input.effectiveAt !== null) {
    context.addIssue({
      code: 'custom',
      path: ['effectiveAt'],
      message: 'Only policy content can have an effective date.',
    })
  }
  if (
    input.effectiveAt &&
    input.validUntil &&
    Date.parse(input.validUntil) <= Date.parse(input.effectiveAt)
  ) {
    context.addIssue({
      code: 'custom',
      path: ['validUntil'],
      message: 'The end date must be later than the effective date.',
    })
  }
}

export const adminCatalogContentDraftCreateSchema = catalogContentDraftFieldsSchema.superRefine(
  validateCatalogContentDraft,
)
export const adminCatalogContentDraftUpdateSchema = catalogContentDraftFieldsSchema
  .extend({ expectedUpdatedAt: z.string().min(1).max(80) })
  .strict()
  .superRefine(validateCatalogContentDraft)
export type AdminCatalogContentDraftInput = z.infer<typeof catalogContentDraftFieldsSchema>
export type AdminCatalogContentDraftUpdate = z.infer<typeof adminCatalogContentDraftUpdateSchema>

export const adminCatalogWorkflowCommandSchema = z
  .object({
    action: z.enum([
      'submit_for_review',
      'request_changes',
      'return_to_draft',
      'publish',
      'archive',
    ]),
    expectedUpdatedAt: z.string().min(1).max(80),
    reasonCode: z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/),
  })
  .strict()
export type AdminCatalogWorkflowCommand = z.infer<typeof adminCatalogWorkflowCommandSchema>

export const adminCatalogVersionCommandSchema = z
  .object({
    expectedUpdatedAt: z.string().min(1).max(80),
    reasonCode: z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/),
  })
  .strict()
export type AdminCatalogVersionCommand = z.infer<typeof adminCatalogVersionCommandSchema>

export const adminCatalogMediaUploadMetadataSchema = z
  .object({
    variant: z.enum(['poster', 'landscape', 'hero', 'cover', 'inline']),
    altText: z.string().trim().min(1).max(300),
    rightsOwner: z.string().trim().min(1).max(200),
    licenseReference: z.string().trim().min(1).max(500),
    rightsStart: z.string().datetime({ offset: true }).nullable(),
    rightsEnd: z.string().datetime({ offset: true }).nullable(),
    expectedUpdatedAt: z.string().min(1).max(80),
  })
  .strict()
  .superRefine((input, context) => {
    if (
      input.rightsStart &&
      input.rightsEnd &&
      Date.parse(input.rightsEnd) <= Date.parse(input.rightsStart)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['rightsEnd'],
        message: 'The rights end date must be later than the start date.',
      })
    }
  })
export type AdminCatalogMediaUploadMetadata = z.infer<typeof adminCatalogMediaUploadMetadataSchema>

export const adminCatalogMediaAssetSchema = z
  .object({
    id: z.string().uuid(),
    variant: z.enum(['poster', 'landscape', 'hero', 'cover', 'inline']),
    altText: z.string().min(1).max(300),
    mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
    width: z.number().int().positive().nullable(),
    height: z.number().int().positive().nullable(),
    rightsStatus: z.enum(['unverified', 'approved', 'rejected', 'expired']),
    rightsOwner: z.string().max(200).nullable(),
    licenseReference: z.string().max(500).nullable(),
    rightsStart: z.string().nullable(),
    rightsEnd: z.string().nullable(),
    updatedAt: z.string(),
    previewUrl: z.string().url().nullable().optional(),
  })
  .strict()
export type AdminCatalogMediaAsset = z.infer<typeof adminCatalogMediaAssetSchema>

export const adminCatalogMediaUploadResponseSchema = z
  .object({ data: adminCatalogMediaAssetSchema })
  .strict()

export const adminCatalogMediaRightsCommandSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'expire']),
    expectedUpdatedAt: z.string().min(1).max(80),
    reasonCode: z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/),
  })
  .strict()
export type AdminCatalogMediaRightsCommand = z.infer<typeof adminCatalogMediaRightsCommandSchema>

export const adminCatalogMediaUnlinkCommandSchema = z
  .object({
    expectedUpdatedAt: z.string().min(1).max(80),
    reasonCode: z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/),
  })
  .strict()
export type AdminCatalogMediaUnlinkCommand = z.infer<typeof adminCatalogMediaUnlinkCommandSchema>

export const adminCatalogAuditEventSchema = z
  .object({
    id: z.string().max(32),
    action: z.enum([
      'created',
      'updated',
      'submitted',
      'changes_requested',
      'published',
      'archived',
      'reopened',
      'discarded',
      'media_linked',
      'media_unlinked',
      'media_rights_approved',
      'media_rights_rejected',
      'media_rights_expired',
    ]),
    target: z.string().max(120),
    actorLabel: z.string().max(120),
    permission: z.string().max(80).nullable(),
    result: z.literal('accepted'),
    reasonCode: z.string().max(80).nullable(),
    requestId: z.string().uuid().nullable(),
    occurredAt: z.string(),
  })
  .strict()
export type AdminCatalogAuditEvent = z.infer<typeof adminCatalogAuditEventSchema>
export const adminCatalogAuditResponseSchema = z
  .object({ data: z.array(adminCatalogAuditEventSchema).max(50) })
  .strict()

export const catalogSlugParamsSchema = z.object({ slug: catalogSlugSchema }).strict()

export const cinemaVenueListQuerySchema = z
  .object({
    citySlug: catalogSlugSchema.optional(),
    locale: catalogLocaleSchema,
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: catalogCursorSchema,
  })
  .strict()

export const cinemaScheduleQuerySchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    citySlug: catalogSlugSchema.optional(),
    movieSlug: catalogSlugSchema.optional(),
    venueSlug: catalogSlugSchema.optional(),
    locale: catalogLocaleSchema,
    limit: z.coerce.number().int().min(1).max(50).default(50),
    cursor: catalogCursorSchema,
  })
  .strict()

/** Filters for the dates / venues / movies that still have bookable sessions. */
export const cinemaScheduleAvailabilityQuerySchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    citySlug: catalogSlugSchema.optional(),
    movieSlug: catalogSlugSchema.optional(),
    venueSlug: catalogSlugSchema.optional(),
    locale: catalogLocaleSchema,
  })
  .strict()

export const cinemaQuoteRequestSchema = z
  .object({
    sessionId: z.string().uuid(),
    locale: catalogLocaleSchema,
    tickets: z
      .array(
        z
          .object({
            ticketClass: catalogSlugSchema,
            quantity: z.number().int().min(1).max(8),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.tickets.reduce((total, item) => total + item.quantity, 0) > 8) {
      context.addIssue({
        code: 'custom',
        path: ['tickets'],
        message: 'At most eight tickets may be quoted.',
      })
    }
    if (new Set(value.tickets.map((item) => item.ticketClass)).size !== value.tickets.length) {
      context.addIssue({
        code: 'custom',
        path: ['tickets'],
        message: 'Ticket classes must be unique.',
      })
    }
  })

export const cinemaQuoteResponseSchema = z
  .object({
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    sessionVersion: z.number().int().positive(),
    priceVersions: z.array(
      z.object({ ruleId: z.string().uuid(), version: z.number().int().positive() }).strict(),
    ),
    lines: z
      .array(
        z
          .object({
            ticketClass: catalogSlugSchema,
            label: z.string().min(1).max(160),
            quantity: z.number().int().min(1).max(8),
            unitAmount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
            unitFee: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
            totalAmount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
            currency: z.string().regex(/^[A-Z]{3}$/),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    totalAmount: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    currency: z.string().regex(/^[A-Z]{3}$/),
    expiresAt: z.string().datetime(),
  })
  .strict()
  .superRefine((quote, context) => {
    const total = quote.lines.reduce((sum, line) => sum + line.totalAmount, 0)
    if (!Number.isSafeInteger(total) || total !== quote.totalAmount) {
      context.addIssue({
        code: 'custom',
        path: ['totalAmount'],
        message: 'Quote total does not match its lines.',
      })
    }
    if (
      quote.lines.some(
        (line) =>
          line.currency !== quote.currency ||
          line.totalAmount !== (line.unitAmount + line.unitFee) * line.quantity,
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['lines'],
        message: 'Quote lines have inconsistent amounts or currencies.',
      })
    }
  })

export const seatGroupSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/),
    row: z
      .string()
      .trim()
      .min(1)
      .max(8)
      .regex(/^[A-Za-z0-9_-]+$/),
    column: z.number().int().min(1).max(500),
    places: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(32)
          .regex(/^[A-Za-z0-9_-]+$/),
      )
      .min(1)
      .max(3),
    type: z.enum(['single', 'vip', 'couple', 'triple']),
    status: z.enum(['active', 'blocked']).default('active'),
  })
  .strict()
  .superRefine((group, context) => {
    const expectedPlaces = group.type === 'couple' ? 2 : group.type === 'triple' ? 3 : 1
    if (group.places.length !== expectedPlaces) {
      context.addIssue({
        code: 'custom',
        path: ['places'],
        message: 'Seat place count must match its group type.',
      })
    }
    if (new Set(group.places).size !== group.places.length) {
      context.addIssue({
        code: 'custom',
        path: ['places'],
        message: 'Seat place IDs must be unique.',
      })
    }
  })

export const seatLayoutSchema = z
  .object({ groups: z.array(seatGroupSchema).min(1).max(5000) })
  .strict()
  .superRefine((layout, context) => {
    const groupIds = new Set<string>()
    const placeIds = new Set<string>()
    for (const [index, group] of layout.groups.entries()) {
      if (groupIds.has(group.id)) {
        context.addIssue({
          code: 'custom',
          path: ['groups', index, 'id'],
          message: 'Seat group IDs must be unique.',
        })
      }
      groupIds.add(group.id)
      for (const placeId of group.places) {
        if (placeIds.has(placeId)) {
          context.addIssue({
            code: 'custom',
            path: ['groups', index, 'places'],
            message: 'Seat place IDs must be unique across the layout.',
          })
        }
        placeIds.add(placeId)
      }
    }
    if (placeIds.size > 5000) {
      context.addIssue({
        code: 'custom',
        path: ['groups'],
        message: 'A published seat layout cannot contain more than 5000 physical places.',
      })
    }
  })

export const cinemaSessionLayoutSchema = z
  .object({
    sessionId: z.string().uuid(),
    sessionVersion: z.number().int().positive(),
    layoutVersion: z.number().int().positive(),
    layout: seatLayoutSchema,
  })
  .strict()

export const seatHoldRequestSchema = z
  .object({
    sessionId: z.string().uuid(),
    seatIds: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(32)
          .regex(/^[A-Za-z0-9_-]+$/),
      )
      .min(1)
      .max(8),
  })
  .strict()
  .superRefine((request, context) => {
    if (new Set(request.seatIds).size !== request.seatIds.length) {
      context.addIssue({ code: 'custom', path: ['seatIds'], message: 'Seat IDs must be unique.' })
    }
  })

const checkoutTicketSelectionSchema = z
  .object({
    ticketClass: catalogSlugSchema,
    quantity: z.number().int().min(1).max(8),
  })
  .strict()

const checkoutConcessionSelectionSchema = z
  .object({
    code: catalogSlugSchema,
    quantity: z.number().int().min(1).max(8),
  })
  .strict()

export const checkoutQuoteRequestSchema = z
  .object({
    holdId: z.string().uuid(),
    locale: catalogLocaleSchema,
    tickets: z.array(checkoutTicketSelectionSchema).min(1).max(8),
    concessions: z.array(checkoutConcessionSelectionSchema).max(7).default([]),
    promotionCode: z
      .string()
      .trim()
      .min(4)
      .max(32)
      .regex(/^[A-Za-z0-9-]+$/)
      .optional(),
    starsToRedeem: z.number().int().min(1).max(1_000_000).optional(),
  })
  .strict()
  .superRefine((request, context) => {
    const ticketQuantity = request.tickets.reduce((total, ticket) => total + ticket.quantity, 0)
    if (ticketQuantity > 8) {
      context.addIssue({
        code: 'custom',
        path: ['tickets'],
        message: 'At most eight tickets may be quoted.',
      })
    }
    if (
      new Set(request.tickets.map((ticket) => ticket.ticketClass)).size !== request.tickets.length
    ) {
      context.addIssue({
        code: 'custom',
        path: ['tickets'],
        message: 'Ticket classes must be unique.',
      })
    }
    if (new Set(request.concessions.map((item) => item.code)).size !== request.concessions.length) {
      context.addIssue({
        code: 'custom',
        path: ['concessions'],
        message: 'Concession codes must be unique.',
      })
    }
  })

export const createOrderRequestSchema = z.object({ quoteId: z.string().uuid() }).strict()
export const bookingOrderListQuerySchema = z
  .object({
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict()
export const retailOrderListQuerySchema = bookingOrderListQuerySchema
export const ticketEmailSchema = z
  .object({
    userId: z.string().uuid(),
    orderId: z.string().uuid(),
    movieTitle: z.string().min(1).max(300),
    cinemaName: z.string().min(1).max(180),
    auditorium: z.string().min(1).max(80),
    format: z.string().min(1).max(80),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    seats: z.array(z.string().min(1).max(32)).min(1).max(8),
    items: z
      .array(
        z.object({ label: z.string().min(1).max(160), quantity: z.number().int().min(1) }).strict(),
      )
      .max(50),
    totalAmount: z.number().int().min(0),
    currency: z.string().regex(/^[A-Z]{3}$/),
    starsEarned: z.number().int().min(0),
  })
  .strict()
export type TicketEmail = z.infer<typeof ticketEmailSchema>
export const cinemaSessionSummariesQuerySchema = z
  .object({
    ids: z
      .string()
      .max(2000)
      .transform((value) => value.split(','))
      .pipe(z.array(z.string().uuid()).min(1).max(50)),
  })
  .strict()
export const cinemaSessionSummarySchema = z.object({
  id: z.string().uuid(),
  movieId: z.string().min(1),
  cinemaId: z.string().min(1),
  cinemaName: z.string().min(1),
  date: z.string().min(1),
  time: z.string().min(1),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  format: z.string().min(1),
  auditoriumId: z.string().min(1),
})
export type CinemaSessionSummary = z.infer<typeof cinemaSessionSummarySchema>

export * from './admin-cinema.js'
export * from './admin-booking.js'
export * from './admin-retail.js'
export * from './admin-overview.js'
export * from './admin-catalog-media.js'
