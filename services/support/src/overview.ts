import type { Pool } from '@cineverse/database'
import type { AdminSupportOverview } from '@cineverse/contracts'
import type { Express } from 'express'
import type { SupportConfig } from './config.js'
import { requireSupportStaff } from './staff-auth.js'

const timeZone = 'Asia/Ho_Chi_Minh'
const caseStatuses = ['new', 'in_progress', 'resolved', 'spam'] as const

/**
 * Read-only staff monitoring summary for support cases. Aggregates only, so it exposes no
 * submitter PII. Must be registered after `registerSupportRoutes`, whose staff-token middleware
 * guards `/internal/v1/support/staff`.
 */
export function registerSupportOverviewRoutes(app: Express, pool: Pool, config: SupportConfig): void {
  app.get('/internal/v1/support/staff/overview', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requireSupportStaff(request, response, config, 'support.cases.read')
    response.json({ data: await readSupportOverview(pool) })
  })
}

async function readSupportOverview(pool: Pool): Promise<AdminSupportOverview> {
  const [statuses, oldest, resolved, days] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      `select status, count(*)::int as count from support.cases group by status`,
    ),
    pool.query<{ hours: number | null }>(
      `select floor(extract(epoch from now() - min(created_at)) / 3600)::int as hours
       from support.cases where status in ('new', 'in_progress')`,
    ),
    pool.query<{ count: number }>(
      `select count(distinct case_id)::int as count from support.case_audit
       where action = 'status_changed' and next_status = 'resolved'
         and created_at >= now() - interval '7 days'`,
    ),
    pool.query<{ date: string; value: number }>(
      `with bounds as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today),
       days as (select (today - offs)::date as day from bounds, generate_series(0, 13) as offs)
       select to_char(d.day, 'YYYY-MM-DD') as date, count(c.id)::int as value
       from days d
       left join support.cases c
         on c.created_at >= (d.day::timestamp at time zone 'Asia/Ho_Chi_Minh')
        and c.created_at < ((d.day + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
       group by d.day order by d.day`,
    ),
  ])

  const casesByStatus = Object.fromEntries(caseStatuses.map((status) => [status, 0])) as
    AdminSupportOverview['casesByStatus']
  for (const row of statuses.rows) {
    if ((caseStatuses as readonly string[]).includes(row.status)) {
      casesByStatus[row.status as (typeof caseStatuses)[number]] = row.count
    }
  }
  const hours = oldest.rows[0]?.hours

  return {
    generatedAt: new Date().toISOString(),
    timeZone,
    casesByStatus,
    openCount: casesByStatus.new + casesByStatus.in_progress,
    oldestOpenCaseAgeHours: hours === null || hours === undefined ? null : Math.max(0, hours),
    resolvedLast7Days: resolved.rows[0]?.count ?? 0,
    newCasesPerDay: days.rows.map((row) => ({ date: row.date, value: row.value })),
  }
}
