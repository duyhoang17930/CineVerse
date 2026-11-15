import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import express from 'express'
import { registerBffRoutes } from '../../services/gateway/dist/bff-routes.js'

test('artwork uploads tolerate storage taking over five seconds; ordinary reads stay bounded', async () => {
  const id = '123e4567-e89b-42d3-a456-426614174000'
  const body = Buffer.from('regression-image-bytes')
  const metadata = {
    variant: 'poster',
    altText: 'Regression',
    rightsOwner: 'QA',
    licenseReference: 'QA',
    rightsStart: null,
    rightsEnd: null,
    expectedUpdatedAt: '2026-11-15T00:00:00Z',
  }
  const upstream = express()
  upstream.get('/internal/identity/session', (_request, response) =>
    response.json({ user: { id } }),
  )
  upstream.post(
    '/internal/v1/catalog/staff/movies/:id/artwork',
    express.raw({ type: 'image/png' }),
    async (request, response) => {
      assert.deepEqual(request.body, body)
      assert.deepEqual(JSON.parse(request.header('x-catalog-media-metadata')), metadata)
      assert.equal(request.header('idempotency-key'), 'regression-upload-key')
      await delay(5500)
      response.status(201).json({
        data: {
          id,
          variant: 'poster',
          altText: 'Regression',
          mediaType: 'image/png',
          width: 10,
          height: 10,
          rightsStatus: 'unverified',
          rightsOwner: 'QA',
          licenseReference: 'QA',
          rightsStart: null,
          rightsEnd: null,
          updatedAt: metadata.expectedUpdatedAt,
        },
      })
    },
  )
  upstream.get('/internal/v1/catalog/staff/movies', async (_request, response) => {
    await delay(5500)
    response.json({ data: [], page: { limit: 20, nextCursor: null } })
  })
  const upstreamServer = upstream.listen(0, '127.0.0.1')
  await once(upstreamServer, 'listening')
  const upstreamUrl = `http://127.0.0.1:${upstreamServer.address().port}`
  const gateway = express()
  registerBffRoutes(gateway, {
    runtime: { environment: 'test', corsOrigins: ['http://localhost:5173'] },
    identityServiceUrl: upstreamUrl,
    internalServiceToken: 'regression',
    sessionCookieName: 'session',
    csrfCookieName: 'csrf',
    services: { catalog: { url: upstreamUrl, token: 'regression' } },
  })
  gateway.use((error, _request, response, _next) => {
    response
      .status(error.status ?? 500)
      .json({ error: { code: error.code, message: error.message } })
  })
  const server = gateway.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const upload = await fetch(`${base}/api/v1/admin/catalog/movies/${id}/artwork`, {
      method: 'POST',
      body,
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: 'session=test; csrf=regression',
        'X-CSRF-Token': 'regression',
        'Content-Type': 'image/png',
        'Idempotency-Key': 'regression-upload-key',
        'X-Catalog-Media-Metadata': JSON.stringify(metadata),
      },
    })
    assert.equal(upload.status, 201, JSON.stringify(await upload.clone().json()))
    assert.equal((await upload.json()).data.rightsStatus, 'unverified')
    const read = await fetch(`${base}/api/v1/admin/catalog/movies`, {
      headers: { Cookie: 'session=test' },
    })
    assert.equal(read.status, 504)
    assert.equal((await read.json()).error.code, 'CATALOG_TIMEOUT')
  } finally {
    server.closeAllConnections()
    upstreamServer.closeAllConnections()
    await Promise.all([
      new Promise((resolve) => server.close(resolve)),
      new Promise((resolve) => upstreamServer.close(resolve)),
    ])
  }
})
