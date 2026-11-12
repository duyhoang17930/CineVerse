import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import { afterEach, beforeEach, describe, it } from 'node:test'
import type { Pool } from '@cineverse/database'
import { createServiceApp } from '@cineverse/http'
import { LocalMediaStore } from '@cineverse/media'
import type { CinemaConfig } from '../src/config.js'
import { registerCinemaRoutes } from '../src/routes.js'

const serviceToken = 'n'.repeat(48)
let server: Server | undefined
let queryCount = 0
let priceQueryCount = 0
let storedQuote: Record<string, unknown> | undefined

const config: CinemaConfig = {
  runtime: {
    serviceName: 'cinema',
    environment: 'test',
    port: 3103,
    corsOrigins: [],
  },
  databaseUrl: 'postgresql://cinema:test@localhost:5432/cinema',
  mediaStore: new LocalMediaStore({
    root: 'test-media/cinema',
    publicBaseUrl: 'http://localhost:3001/api/media',
    signingKey: 'test-cinema-media-signing-key-0001',
    service: 'cinema',
    buckets: ['cinema-private'],
  }),
  serviceToken,
  identityServiceUrl: 'http://identity:3000',
  identityStaffServiceToken: 's'.repeat(48),
}

describe('cinema API', () => {
  beforeEach(() => {
    queryCount = 0
    priceQueryCount = 0
    storedQuote = undefined
  })

  afterEach(async () => {
    if (!server) return
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => {
      server!.close((error) => (error ? reject(error) : resolve()))
    })
    server = undefined
  })

  it('requires the cinema service token before querying the database', async () => {
    const app = await startCinemaServer()
    const response = await fetch(`${app}/internal/v1/cinema/cities`)

    assert.equal(response.status, 401)
    assert.equal(queryCount, 0)
  })

  it('rejects invalid calendar dates before querying schedules', async () => {
    const app = await startCinemaServer()
    const response = await fetch(`${app}/internal/v1/cinema/schedules?date=2026-02-30`, {
      headers: { 'X-CineVerse-Service-Token': serviceToken },
    })
    const body = (await response.json()) as { error: { code: string } }

    assert.equal(response.status, 400)
    assert.equal(body.error.code, 'DATE_INVALID')
    assert.equal(queryCount, 0)
  })

  it('calculates quotes on the server and returns the same quote for an idempotent retry', async () => {
    const app = await startCinemaServer()
    const request = {
      sessionId: '123e4567-e89b-42d3-a456-426614174000',
      locale: 'vi',
      tickets: [{ ticketClass: 'adult', quantity: 2 }],
    }
    const headers = {
      'Content-Type': 'application/json',
      'Idempotency-Key': 'quote-request-0123456789',
      'X-CineVerse-Service-Token': serviceToken,
    }
    const first = await fetch(`${app}/internal/v1/cinema/quotes`, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    })
    const firstBody = (await first.json()) as {
      data: {
        id: string
        totalAmount: number
        currency: string
        lines: Array<{ quantity: number }>
      }
    }

    assert.equal(first.status, 201)
    assert.equal(firstBody.data.totalAmount, 102000)
    assert.equal(firstBody.data.currency, 'VND')
    assert.equal(firstBody.data.lines[0]?.quantity, 2)
    assert.equal(priceQueryCount, 1)

    const retry = await fetch(`${app}/internal/v1/cinema/quotes`, {
      method: 'POST',
      headers,
      body: JSON.stringify(request),
    })
    const retryBody = (await retry.json()) as { data: { id: string; totalAmount: number } }
    assert.equal(retry.status, 201)
    assert.equal(retryBody.data.id, firstBody.data.id)
    assert.equal(retryBody.data.totalAmount, firstBody.data.totalAmount)
    assert.equal(priceQueryCount, 1)
  })
})

async function startCinemaServer(): Promise<string> {
  const app = createServiceApp({
    config: config.runtime,
    registerRoutes: (serviceApp) => registerCinemaRoutes(serviceApp, createFakePool(), config),
  })
  server = createServer(app)
  await new Promise<void>((resolve, reject) => {
    server!.once('error', reject)
    server!.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Cinema test server did not bind')
  return `http://127.0.0.1:${address.port}`
}

function createFakePool(): Pool {
  const fakeClient = {
    query: async (sql: string, values?: unknown[]) => {
      queryCount += 1
      if (/^(begin|commit|rollback)$/i.test(sql.trim())) return { rows: [] }
      if (sql.includes('pg_advisory_xact_lock')) return { rows: [] }
      if (sql.includes('from cinema.price_quotes where idempotency_key')) {
        return { rows: storedQuote ? [storedQuote] : [] }
      }
      if (sql.includes('from cinema.sessions session')) {
        return {
          rows: [
            {
              id: '123e4567-e89b-42d3-a456-426614174000',
              version: 3,
              venue_id: '123e4567-e89b-42d3-a456-426614174001',
              format_slug: '2d-subbed',
              timezone: 'Asia/Ho_Chi_Minh',
              starts_at: new Date(Date.now() + 86_400_000),
              sales_state: 'open',
              local_date: '2026-10-29',
              day_of_week: 4,
              local_time: '20:00:00',
            },
          ],
        }
      }
      if (sql.includes('from cinema.pricing_rules rule')) {
        priceQueryCount += 1
        return {
          rows: [
            {
              rule_id: '123e4567-e89b-42d3-a456-426614174002',
              rule_version: 2,
              ticket_class_slug: 'adult',
              ticket_class_locale: 'vi',
              label: 'Adult',
              amount: '50000',
              fee_amount: '1000',
              currency: 'VND',
              format_specific: true,
              locale_specific: true,
              priority: 1,
            },
          ],
        }
      }
      if (sql.includes('insert into cinema.price_quotes')) {
        storedQuote = {
          id: '123e4567-e89b-42d3-a456-426614174003',
          idempotency_key: values?.[0],
          request_fingerprint: values?.[1],
          session_id: values?.[2],
          session_version: values?.[3],
          price_versions: JSON.parse(String(values?.[4])),
          lines: JSON.parse(String(values?.[5])),
          total_amount: String(values?.[6]),
          currency: values?.[7],
          expires_at: values?.[8],
          created_at: new Date(),
        }
        return { rows: [storedQuote] }
      }
      throw new Error('Unexpected cinema quote query')
    },
    release: () => {},
  }
  return {
    connect: async () => fakeClient,
  } as unknown as Pool
}
