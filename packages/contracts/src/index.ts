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
  })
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
