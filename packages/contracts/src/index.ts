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
