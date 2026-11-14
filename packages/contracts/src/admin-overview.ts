import { z } from 'zod'

// Admin overview staff contracts. Owned by the overview admin workstream.
export const adminOverviewContractsVersion = z.literal(1)

const count = z.number().int().min(0).safe()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const amount = z.string().regex(/^(0|[1-9]\d{0,30})$/)
const currency = z.string().regex(/^[A-Z]{3}$/)

/** One calendar day in Asia/Ho_Chi_Minh; series always contain every day including zeros. */
export const adminOverviewDailyCountSchema = z.object({ date: isoDate, value: count }).strict()
export type AdminOverviewDailyCount = z.infer<typeof adminOverviewDailyCountSchema>

export const adminOverviewDailyAmountSchema = z.object({ date: isoDate, amount }).strict()
export type AdminOverviewDailyAmount = z.infer<typeof adminOverviewDailyAmountSchema>

const dailyCounts = z.array(adminOverviewDailyCountSchema).max(31)

// Catalog -------------------------------------------------------------------

/**
 * Movie and content counts are distinct titles (version groups) per status: a published
 * title with a pending draft revision is counted once under `published` and once under `draft`.
 */
export const adminCatalogOverviewSchema = z
  .object({
    data: z
      .object({
        generatedAt: z.string().datetime({ offset: true }),
        timeZone: z.literal('Asia/Ho_Chi_Minh'),
        moviesByStatus: z
          .object({
            draft: count,
            in_review: count,
            changes_requested: count,
            published: count,
            archived: count,
          })
          .strict(),
        publishedMoviesByReleaseStatus: z
          .object({ now_showing: count, coming_soon: count, ended: count })
          .strict(),
        contentByKindAndStatus: z
          .array(
            z
              .object({
                kind: z.enum(['article', 'policy', 'faq', 'service']),
                status: z.enum(['draft', 'in_review', 'changes_requested', 'published', 'archived']),
                count,
              })
              .strict(),
          )
          .max(20),
        mediaByRightsStatus: z
          .object({ unverified: count, approved: count, rejected: count, expired: count })
          .strict(),
        recentAuditEvents: z
          .array(
            z
              .object({
                id: z.string().regex(/^\d{1,20}$/),
                action: z.enum([
                  'created',
                  'updated',
                  'submitted',
                  'changes_requested',
                  'published',
                  'archived',
                  'reopened',
                  'discarded',
                ]),
                entityType: z.enum(['movie', 'content_entry', 'editorial_shelf']),
                title: z.string().max(240).nullable(),
                toStatus: z.string().max(40),
                occurredAt: z.string().datetime({ offset: true }),
              })
              .strict(),
          )
          .max(10),
        changesPerDay: dailyCounts,
      })
      .strict(),
  })
  .strict()
export type AdminCatalogOverviewResponse = z.infer<typeof adminCatalogOverviewSchema>
export type AdminCatalogOverview = AdminCatalogOverviewResponse['data']

// Payments ------------------------------------------------------------------

export const adminPaymentsOverviewSchema = z
  .object({
    data: z
      .object({
        generatedAt: z.string().datetime({ offset: true }),
        timeZone: z.literal('Asia/Ho_Chi_Minh'),
        attemptsByStatus: z
          .object({
            provider_unconfigured: count,
            pending: count,
            succeeded: count,
            failed: count,
            cancelled: count,
            late_success: count,
            refund_pending: count,
            refunded: count,
            reconciliation_required: count,
          })
          .strict(),
        /** Attempts needing staff attention: reconciliation_required + late_success + refund_pending. */
        needsAttentionCount: count,
        attemptsPerDay: dailyCounts,
        /** Succeeded attempts grouped by currency; totals are all-time, per-day by attempt creation. */
        succeeded: z
          .array(
            z
              .object({
                currency,
                totalAmount: amount,
                amountPerDay: z.array(adminOverviewDailyAmountSchema).max(31),
              })
              .strict(),
          )
          .max(10),
      })
      .strict(),
  })
  .strict()
export type AdminPaymentsOverviewResponse = z.infer<typeof adminPaymentsOverviewSchema>
export type AdminPaymentsOverview = AdminPaymentsOverviewResponse['data']

// Support -------------------------------------------------------------------

export const adminSupportOverviewSchema = z
  .object({
    data: z
      .object({
        generatedAt: z.string().datetime({ offset: true }),
        timeZone: z.literal('Asia/Ho_Chi_Minh'),
        casesByStatus: z
          .object({ new: count, in_progress: count, resolved: count, spam: count })
          .strict(),
        /** new + in_progress */
        openCount: count,
        /** Age in whole hours of the oldest open case, or null when nothing is open. */
        oldestOpenCaseAgeHours: count.nullable(),
        /** Distinct cases moved to resolved in the last 7 days (rolling). */
        resolvedLast7Days: count,
        newCasesPerDay: dailyCounts,
      })
      .strict(),
  })
  .strict()
export type AdminSupportOverviewResponse = z.infer<typeof adminSupportOverviewSchema>
export type AdminSupportOverview = AdminSupportOverviewResponse['data']
