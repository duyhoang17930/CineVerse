import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { afterEach, beforeEach, describe, it } from 'node:test'
import type { Pool } from '@cineverse/database'
import { createServiceApp } from '@cineverse/http'
import { LocalMediaStore } from '@cineverse/media'
import type { CatalogConfig } from '../src/config.js'
import { registerCatalogRoutes } from '../src/routes.js'

const serviceToken = 'c'.repeat(48)
let server: Server | undefined
let revision = 7
let movieQueryCount = 0

const config: CatalogConfig = {
  runtime: {
    serviceName: 'catalog',
    environment: 'test',
    port: 3102,
    corsOrigins: [],
  },
  databaseUrl: 'postgresql://catalog:test@localhost:5432/catalog',
  mediaStore: new LocalMediaStore({
    root: 'test-media/catalog',
    publicBaseUrl: 'http://localhost:3001/api/media',
    signingKey: 'test-catalog-media-signing-key-0001',
    service: 'catalog',
    buckets: ['catalog-private'],
  }),
  serviceToken,
}

describe('catalog read API', () => {
  beforeEach(() => {
    revision = 7
    movieQueryCount = 0
  })

  afterEach(async () => {
    if (!server) return
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => (error ? reject(error) : resolve()))
    })
    server = undefined
  })

  it('requires the catalog service token before querying the database', async () => {
    const app = await startCatalogServer()
    const response = await fetch(`${app}/internal/v1/catalog/movies`)

    assert.equal(response.status, 401)
    assert.equal(movieQueryCount, 0)
  })

  it('returns bounded published summaries and rejects cursors from an older revision', async () => {
    const app = await startCatalogServer()
    const first = await fetch(`${app}/internal/v1/catalog/movies?limit=1`, {
      headers: { 'X-CineVerse-Service-Token': serviceToken },
    })
    const firstBody = (await first.json()) as {
      data: Array<{ slug: string; artwork: { poster: string | null } }>
      page: { nextCursor: string | null }
    }

    assert.equal(first.status, 200)
    assert.equal(first.headers.get('x-catalog-revision'), '7')
    assert.equal(first.headers.get('etag')?.startsWith('"'), true)
    assert.equal(firstBody.data.length, 1)
    assert.equal(firstBody.data[0]?.slug, 'first-movie')
    assert.equal(firstBody.data[0]?.artwork.poster, null)
    assert.ok(firstBody.page.nextCursor)

    revision = 8
    const next = await fetch(
      `${app}/internal/v1/catalog/movies?limit=1&cursor=${encodeURIComponent(firstBody.page.nextCursor!)}`,
      { headers: { 'X-CineVerse-Service-Token': serviceToken } },
    )
    const nextBody = (await next.json()) as { error: { code: string } }

    assert.equal(next.status, 409)
    assert.equal(nextBody.error.code, 'CURSOR_STALE')
    assert.equal(movieQueryCount, 1)
  })
})

async function startCatalogServer(): Promise<string> {
  const app = createServiceApp({
    config: config.runtime,
    registerRoutes: (serviceApp) => registerCatalogRoutes(serviceApp, createFakePool(), config),
  })
  server = createServer(app)
  await new Promise<void>((resolve, reject) => {
    server!.once('error', reject)
    server!.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Catalog test server did not bind')
  return `http://127.0.0.1:${address.port}`
}

function createFakePool(): Pool {
  const rows = [movie('first-movie'), movie('second-movie')]
  return {
    query: async (sql: string, values?: unknown[]) => {
      if (sql.includes('catalog.publication_revision')) {
        return { rows: [{ revision: String(revision) }] }
      }
      if (sql.includes('with selected as')) {
        movieQueryCount += 1
        return {
          rows: values?.[6] ? rows.slice(1) : rows,
        }
      }
      throw new Error('Unexpected catalog query')
    },
  } as unknown as Pool
}

function movie(slug: string) {
  return {
    id: `${slug}-id`,
    slug,
    locale: 'vi',
    title: slug,
    synopsis: null,
    release_date: null,
    duration_minutes: null,
    age_rating: null,
    score: null,
    release_status: 'coming_soon',
    genres: [],
    artworks: [],
  }
}
