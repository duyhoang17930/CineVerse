import type { Pool } from '@cineverse/database'
import type { AdminPaymentsOverview } from '@cineverse/contracts'
import type { Express } from 'express'
import { requirePaymentsStaff } from './auth.js'
import type { PaymentsConfig } from './config.js'

const timeZone = 'Asia/Ho_Chi_Minh'
const attemptStatuses = [
  'provider_unconfigured',
  'pending',
  'succeeded',
  'failed',
  'cancelled',
  'late_success',
  'refund_pending',
  'refunded',
  'reconciliation_required',
] as const
const attentionStatuses = ['reconciliation_required', 'late_success', 'refund_pending'] as const

/** Read-only staff monitoring summary for payment attempts. No order, member or provider refs. */
export function registerPaymentsOverviewRoutes(
  app: Express,
  pool: Pool,
  config: PaymentsConfig,
): void {
  app.get('/internal/v1/payments/staff/overview', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requirePaymentsStaff(request, response, config, 'payments.reconciliation.read')
    response.json({ data: await readPaymentsOverview(pool) })
  })
}

/** Daily series bucket attempts by `created_at` in Asia/Ho_Chi_Minh. */
async function readPaymentsOverview(pool: Pool): Promise<AdminPaymentsOverview> {
  const [statuses, days, totals, dailyAmounts] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      `select status, count(*)::int as count from payments.payment_attempts group by status`,
    ),
    pool.query<{ date: string; value: number }>(
      `with bounds as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today),
       days as (select (today - offs)::date as day from bounds, generate_series(0, 13) as offs)
       select to_char(d.day, 'YYYY-MM-DD') as date, count(p.id)::int as value
       from days d
       left join payments.payment_attempts p
         on p.created_at >= (d.day::timestamp at time zone 'Asia/Ho_Chi_Minh')
        and p.created_at < ((d.day + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
       group by d.day order by d.day`,
    ),
    pool.query<{ currency: string; total: string }>(
      `select currency::text as currency, sum(amount)::text as total
       from payments.payment_attempts where status = 'succeeded'
       group by currency order by currency`,
    ),
    pool.query<{ currency: string; date: string; amount: string }>(
      `with bounds as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today)
       select currency::text as currency,
         to_char((created_at at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') as date,
         sum(amount)::text as amount
       from payments.payment_attempts, bounds
       where status = 'succeeded'
         and created_at >= ((today - 13)::timestamp at time zone 'Asia/Ho_Chi_Minh')
       group by 1, 2`,
    ),
  ])

  const attemptsByStatus = Object.fromEntries(attemptStatuses.map((status) => [status, 0])) as
    AdminPaymentsOverview['attemptsByStatus']
  for (const row of statuses.rows) {
    if ((attemptStatuses as readonly string[]).includes(row.status)) {
      attemptsByStatus[row.status as (typeof attemptStatuses)[number]] = row.count
    }
  }
  const dates = days.rows.map((row) => row.date)
  const amountByKey = new Map(
    dailyAmounts.rows.map((row) => [row.currency.trim() + ':' + row.date, row.amount]),
  )

  return {
    generatedAt: new Date().toISOString(),
    timeZone,
    attemptsByStatus,
    needsAttentionCount: attentionStatuses.reduce((sum, status) => sum + attemptsByStatus[status], 0),
    attemptsPerDay: days.rows.map((row) => ({ date: row.date, value: row.value })),
    succeeded: totals.rows.map((row) => {
      const currency = row.currency.trim()
      return {
        currency,
        totalAmount: row.total,
        amountPerDay: dates.map((date) => ({
          date,
          amount: amountByKey.get(currency + ':' + date) ?? '0',
        })),
      }
    }),
  }
}
