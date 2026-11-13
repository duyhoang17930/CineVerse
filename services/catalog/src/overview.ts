import type { Pool } from '@cineverse/database'
import type { AdminCatalogOverview } from '@cineverse/contracts'
import type { Express } from 'express'
import { requireCatalogStaff } from './auth.js'
import type { CatalogConfig } from './config.js'

const timeZone = 'Asia/Ho_Chi_Minh'
const movieStatuses = ['draft', 'in_review', 'changes_requested', 'published', 'archived'] as const
const releaseStatuses = ['now_showing', 'coming_soon', 'ended'] as const
const rightsStatuses = ['unverified', 'approved', 'rejected', 'expired'] as const

/** Read-only staff monitoring summary for the catalog. Registered after the main catalog routes. */
export function registerCatalogOverviewRoutes(app: Express, pool: Pool, config: CatalogConfig): void {
  app.get('/internal/v1/catalog/staff/overview', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    response.json({ data: await readCatalogOverview(pool) })
  })
}

/**
 * Movies and content entries are versioned rows sharing a `version_group_id`; counts are
 * distinct version groups per status, so one title with a published version and a newer draft
 * counts once under each. Release status uses each title's latest published version.
 */
async function readCatalogOverview(pool: Pool): Promise<AdminCatalogOverview> {
  const [movies, releases, content, media, audit, days] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      `select status, count(distinct version_group_id)::int as count
       from catalog.movies group by status`,
    ),
    pool.query<{ release_status: string; count: number }>(
      `select release_status, count(*)::int as count from (
         select distinct on (version_group_id) release_status
         from catalog.movies where status = 'published'
         order by version_group_id, version desc
       ) latest group by release_status`,
    ),
    pool.query<{
      kind: AdminCatalogOverview['contentByKindAndStatus'][number]['kind']
      status: AdminCatalogOverview['contentByKindAndStatus'][number]['status']
      count: number
    }>(
      `select kind, status, count(distinct version_group_id)::int as count
       from catalog.content_entries group by kind, status order by kind, status`,
    ),
    pool.query<{ rights_status: string; count: number }>(
      `select rights_status, count(*)::int as count from catalog.media_assets group by rights_status`,
    ),
    pool.query<{
      id: string
      action: AdminCatalogOverview['recentAuditEvents'][number]['action']
      entityType: AdminCatalogOverview['recentAuditEvents'][number]['entityType']
      title: string | null
      toStatus: string
      occurredAt: Date
    }>(
      `select a.id::text as id, a.action, a.entity_type as "entityType",
         coalesce(m.title, c.title) as title, a.to_status as "toStatus",
         a.occurred_at as "occurredAt"
       from (select id, action, entity_type, entity_id, to_status, occurred_at
             from catalog.audit_log order by id desc limit 10) a
       left join catalog.movies m on a.entity_type = 'movie' and m.id = a.entity_id
       left join catalog.content_entries c
         on a.entity_type = 'content_entry' and c.id = a.entity_id
       order by a.id desc`,
    ),
    pool.query<{ date: string; value: number }>(
      `with bounds as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today),
       days as (select (today - offs)::date as day from bounds, generate_series(0, 13) as offs)
       select to_char(d.day, 'YYYY-MM-DD') as date, count(a.id)::int as value
       from days d
       left join catalog.audit_log a
         on a.occurred_at >= (d.day::timestamp at time zone 'Asia/Ho_Chi_Minh')
        and a.occurred_at < ((d.day + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
       group by d.day order by d.day`,
    ),
  ])

  return {
    generatedAt: new Date().toISOString(),
    timeZone,
    moviesByStatus: tally(movieStatuses, movies.rows, (row) => row.status),
    publishedMoviesByReleaseStatus: tally(releaseStatuses, releases.rows, (row) => row.release_status),
    contentByKindAndStatus: content.rows.map((row) => ({
      kind: row.kind,
      status: row.status,
      count: row.count,
    })),
    mediaByRightsStatus: tally(rightsStatuses, media.rows, (row) => row.rights_status),
    recentAuditEvents: audit.rows.map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      title: row.title,
      toStatus: row.toStatus,
      occurredAt: row.occurredAt.toISOString(),
    })),
    changesPerDay: days.rows.map((row) => ({ date: row.date, value: row.value })),
  }
}

function tally<K extends string, R extends { count: number }>(
  keys: readonly K[],
  rows: R[],
  keyOf: (row: R) => string,
): Record<K, number> {
  const result = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>
  for (const row of rows) {
    const key = keyOf(row)
    if ((keys as readonly string[]).includes(key)) result[key as K] = row.count
  }
  return result
}
