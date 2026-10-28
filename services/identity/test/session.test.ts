import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Request, Response } from 'express'
import type { Session } from '@supabase/supabase-js'
import type { IdentityConfig } from '../src/config.js'
import { assertCsrf, readSession, setSessionCookie, type SealedSession } from '../src/sessions.js'

const key = Buffer.alloc(32, 7)
const config: IdentityConfig = {
  runtime: {
    serviceName: 'identity',
    environment: 'production',
    port: 3101,
    corsOrigins: ['https://cineverse.example'],
  },
  supabaseUrl: 'https://project.supabase.co',
  supabasePublishableKey: 'publishable-test-key',
  sessionCookieKey: key,
  internalServiceToken: 'internal-service-test-token-0123456789',
  siteUrl: 'https://cineverse.example',
  identityDatabaseUrl: 'postgresql://identity:secret@db.example/postgres',
  sessionCookieName: '__Host-cv-session',
  csrfCookieName: '__Host-cv-csrf',
}

test('session cookies are encrypted, HttpOnly, Secure and round-trip only through the server', async () => {
  const setCookies: string[] = []
  const response = {
    append: (_header: string, value: string) => setCookies.push(value),
  } as Response
  const session = {
    access_token: 'access-token-secret',
    refresh_token: 'refresh-token-secret',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
  } as unknown as Session

  await setSessionCookie(response, session, config)

  assert.equal(setCookies.length, 1)
  assert.match(setCookies[0], /^__Host-cv-session=/)
  assert.match(setCookies[0], /; HttpOnly/)
  assert.match(setCookies[0], /; Secure/)
  assert.match(setCookies[0], /; SameSite=Lax/)
  assert.doesNotMatch(setCookies[0], /access-token-secret|refresh-token-secret/)

  const cookieValue = setCookies[0].split(';', 1)[0].split('=', 2)[1]
  const request = { headers: { cookie: `__Host-cv-session=${cookieValue}` } } as Request
  const decoded = await readSession(request, config)
  assert.ok(decoded)
  assert.equal(decoded.accessToken, 'access-token-secret')
  assert.equal(decoded.refreshToken, 'refresh-token-secret')
})

test('tampered session cookies are rejected', async () => {
  const request = {
    headers: { cookie: '__Host-cv-session=not.a.valid.cookie' },
  } as Request
  assert.equal(await readSession(request, config), null)
})

test('mutations require the allowed origin and matching CSRF cookie/header', () => {
  const token = 'csrf-token-value'
  const validRequest = makeRequest('https://cineverse.example', token, token)
  assert.doesNotThrow(() => assertCsrf(validRequest, config))

  assert.throws(() => assertCsrf(makeRequest('https://attacker.example', token, token), config), {
    message: 'The request could not be verified.',
  })
  assert.throws(
    () => assertCsrf(makeRequest('https://cineverse.example', token, 'different-token'), config),
    { message: 'The request could not be verified.' },
  )
})

function makeRequest(origin: string, cookieToken: string, headerToken: string): Request {
  const headers: Record<string, string> = {
    origin,
    cookie: `__Host-cv-csrf=${cookieToken}`,
    'x-csrf-token': headerToken,
  }
  return {
    headers,
    header: (name: string) => headers[name.toLowerCase()],
  } as unknown as Request
}
