import { readFile } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const migrationSets = {
  identity: [
    '20261028000001_identity_foundation.sql',
    '20261028000006_identity_stars_reservations.sql',
    '20261028000012_security_staff_roles.sql',
  ],
  catalog: [
    '20261028000002_catalog_content.sql',
    '20261028000014_catalog_staff_drafts.sql',
    '20261028000015_catalog_private_media_uploads.sql',
    '20261113000001_catalog_source_media.sql',
    '20261113000002_catalog_source_media_revision.sql',
    '20261113000003_catalog_cloudinary_source_media.sql',
    '20261113000004_catalog_galaxy_enrichment.sql',
    '20261113000005_catalog_screen_content.sql',
    '20261113000006_catalog_navigation_content.sql',
    '20261113000007_catalog_archive_missing_art_or_trailer.sql',
    '20261113000013_catalog_media_management.sql',
    '20261114000001_catalog_draft_discard.sql',
    '20261114000003_galaxy_cinema_content.sql',
    '20261114000004_galaxy_cinema_media.sql',
    '20261114000005_catalog_literal_newlines.sql',
    '20261114000007_galaxy_movie_metadata.sql',
    '20261114000009_galaxy_promotions.sql',
    '20261114000010_galaxy_imax.sql',
    '20261114000011_catalog_cineverse_brand.sql',
    '20261114000014_catalog_accent_insensitive_search.sql',
    '20261114000016_galaxy_article_bodies.sql',
    '20261114000017_galaxy_movie_genres_durations.sql',
    '20261114000018_catalog_footer_company_social.sql',
    '20261114000019_catalog_support_contact_cineverse.sql',
  ],
  cinema: [
    '20261028000003_cinema_schedule_pricing.sql',
    '20261113000010_cinema_staff_management.sql',
    '20261114000002_galaxy_cinema_directory.sql',
    '20261114000008_demo_schedule_to_2027.sql',
    '20261114000012_cinema_cineverse_brand.sql',
  ],
  booking: [
    '20261028000004_seat_inventory_holds.sql',
    '20261028000005_booking_orders_checkout.sql',
    '20261028000007_booking_promotions_stars.sql',
    '20261028000011_booking_event_delivery.sql',
    '20261113000011_booking_offer_management.sql',
    '20261114000020_booking_payment_confirmation_events.sql',
    '20261220000001_booking_stars_earning.sql',
    '20261220000002_booking_ticket_email_events.sql',
  ],
  payments: [
    '20261028000008_payments_attempts.sql',
    '20261221000001_payments_order_type.sql',
  ],
  retail: [
    '20261028000009_retail_commerce.sql',
    '20261028000011_retail_event_delivery.sql',
    '20261113000012_retail_staff_management.sql',
    '20261114000006_retail_cloudinary_image_urls.sql',
    '20261114000013_retail_cineverse_brand.sql',
    '20261114000015_retail_demo_stock.sql',
    '20261221000002_retail_payment_confirmation.sql',
  ],
  support: [
    '20261028000010_support_cases.sql',
    '20261028000011_support_staff_note_idempotency.sql',
    '20261028000013_support_staff_read_audit.sql',
  ],
}

function required(name) {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required`)
  return value
}

for (const [service, migrationFiles] of Object.entries(migrationSets)) {
  const pool = new Pool({ connectionString: required(`${service.toUpperCase()}_MIGRATION_URL`) })
  try {
    const identity = await pool.query('select current_database() as database')
    if (identity.rows[0]?.database !== `cineverse_${service}`) {
      throw new Error(`${service} migration URL points at an unexpected database`)
    }

    await pool.query(`
      create table if not exists public.cineverse_migrations (
        migration text primary key,
        applied_at timestamptz not null default now()
      )
    `)

    for (const filename of migrationFiles) {
      const sql = await readFile(resolve(root, 'db', 'migrations', filename), 'utf8')
      if (await applyOnce(pool, filename, sql)) {
        process.stdout.write(`Applied ${filename} to ${service}.\n`)
      }
    }

    const seedFiles = [`${service}.sql`, ...(service === 'catalog' ? ['catalog-galaxy.sql'] : [])]
    for (const filename of seedFiles) {
      const seed = resolve(root, 'db', 'seeds', filename)
      try {
        const sql = await readFile(seed, 'utf8')
        await pool.query(sql)
        process.stdout.write(`Applied ${filename} seed to ${service}.\n`)
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error
      }
    }
  } finally {
    await pool.end()
  }
}

async function applyOnce(pool, name, sql) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const found = await client.query(
      'select 1 from public.cineverse_migrations where migration = $1',
      [name],
    )
    if (found.rowCount) {
      await client.query('commit')
      return false
    }
    await client.query(stripTransaction(sql))
    await client.query('reset role')
    await client.query('insert into public.cineverse_migrations (migration) values ($1)', [name])
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

function stripTransaction(sql) {
  const withoutStart = sql.replace(/^\s*begin\s*;\s*/i, '')
  return withoutStart.replace(/\s*commit\s*;\s*$/i, '')
}
