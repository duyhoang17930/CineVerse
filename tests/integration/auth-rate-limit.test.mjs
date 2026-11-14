import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import { registerAuthRoutes } from '../../services/gateway/dist/auth-routes.js'

test('navigation reads do not consume the login budget; login throttling remains enforced', async () => {
  const identity = express()
  identity.use(express.json())
  identity.use((_request, response) => response.json({ user: null }))
  const upstream = identity.listen(0, '127.0.0.1')
  await once(upstream, 'listening')
  const gateway = express()
  gateway.use(express.json())
  registerAuthRoutes(gateway, {
    runtime: { environment: 'test', corsOrigins: [] },
    identityServiceUrl: `http://127.0.0.1:${upstream.address().port}`,
    internalServiceToken: 'local-regression-test-service-token',
    csrfCookieName: 'regression_csrf',
  })
  const server = gateway.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    for (let index = 0; index < 40; index++) {
      const response = await fetch(base + '/api/auth/session')
      assert.equal(response.status, 200, `session read ${index + 1}`)
      await response.arrayBuffer()
    }
    for (let index = 0; index < 30; index++) {
      const response = await fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'regression@cineverse.test', password: 'Local-regression-123!' }),
      })
      assert.equal(response.status, 200, `login request ${index + 1}`)
      await response.arrayBuffer()
    }
    const throttled = await fetch(base + '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'regression@cineverse.test', password: 'Local-regression-123!' }),
    })
    assert.equal(throttled.status, 429)
    assert.equal((await throttled.json()).error.code, 'RATE_LIMITED')
    const session = await fetch(base + '/api/auth/session')
    assert.equal(session.status, 200, 'login throttling must not disable session reads')
    await session.arrayBuffer()
    const csrf = await fetch(base + '/api/auth/csrf')
    assert.equal(csrf.status, 204)
    assert.ok(csrf.headers.get('X-CSRF-Token'))
  } finally {
    await Promise.all([new Promise(resolve => server.close(resolve)), new Promise(resolve => upstream.close(resolve))])
  }
})
