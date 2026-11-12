import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import { hashPassword, verifyPassword } from './passwords.js'

export interface IdentityUser {
  id: string
  email: string
  displayName: string | null
}

export interface AuthSession {
  sessionId: string
  sessionStartedAt: number
  user: IdentityUser
}

export async function registerUser(
  pool: Pool,
  input: { email: string; password: string; displayName?: string },
  requireEmailConfirmation: boolean,
): Promise<{ user: IdentityUser; token?: string }> {
  const email = normalizeEmail(input.email)
  const passwordHash = await hashPassword(input.password)
  const userId = randomUUID()
  const client = await pool.connect()
  try {
    await client.query('begin')
    const created = await client.query<{ id: string; email: string }>(
      `insert into identity.users (id, email, password_hash, email_verified)
       values ($1, $2, $3, $4)
       returning id, email`,
      [userId, email, passwordHash, !requireEmailConfirmation],
    )
    await createUserRecords(client, userId, input.displayName ?? null)
    const user = { ...created.rows[0]!, displayName: input.displayName ?? null }
    const token = requireEmailConfirmation
      ? await issueAuthToken(client, userId, 'signup', 60 * 60)
      : undefined
    await client.query('commit')
    return { user, token }
  } catch (error) {
    await client.query('rollback')
    if (isUniqueViolation(error)) {
      throw new HttpError(409, 'EMAIL_ALREADY_REGISTERED', 'An account already uses this email.')
    }
    throw error
  } finally {
    client.release()
  }
}

export async function authenticateUser(
  pool: Pool,
  emailInput: string,
  password: string,
): Promise<IdentityUser> {
  const result = await pool.query<{
    id: string
    email: string
    password_hash: string
    email_verified: boolean
    display_name: string | null
  }>(
    `select u.id, u.email, u.password_hash, u.email_verified, p.display_name
     from identity.users u
     left join identity.profiles p on p.id = u.id
     where u.email = $1`,
    [normalizeEmail(emailInput)],
  )
  const user = result.rows[0]
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }
  if (!user.email_verified) {
    throw new HttpError(403, 'EMAIL_VERIFICATION_REQUIRED', 'Verify your email before signing in.')
  }
  return { id: user.id, email: user.email, displayName: user.display_name }
}

export async function createSession(pool: Pool, userId: string): Promise<AuthSession> {
  const sessionId = randomUUID()
  const now = Math.floor(Date.now() / 1000)
  const expiresAt = new Date((now + 12 * 60 * 60) * 1000)
  await pool.query(
    `insert into identity.auth_sessions (id, user_id, expires_at)
     values ($1, $2, $3)`,
    [sessionId, userId, expiresAt],
  )
  const user = await readUser(pool, userId)
  if (!user) throw new HttpError(500, 'USER_NOT_FOUND', 'The account could not be read.')
  return { sessionId, sessionStartedAt: now, user }
}

export async function readSessionUser(pool: Pool, sessionId: string): Promise<IdentityUser | null> {
  const result = await pool.query<{
    id: string
    email: string
    display_name: string | null
  }>(
    `select u.id, u.email, p.display_name
     from identity.auth_sessions s
     join identity.users u on u.id = s.user_id
     left join identity.profiles p on p.id = u.id
     where s.id = $1 and s.revoked_at is null and s.expires_at > now() and u.email_verified`,
    [sessionId],
  )
  const user = result.rows[0]
  return user ? { id: user.id, email: user.email, displayName: user.display_name } : null
}

export async function revokeSession(pool: Pool, sessionId: string): Promise<void> {
  await pool.query(
    `update identity.auth_sessions set revoked_at = now()
     where id = $1 and revoked_at is null`,
    [sessionId],
  )
}

export async function refreshSession(pool: Pool, sessionId: string): Promise<AuthSession | null> {
  const result = await pool.query<{ user_id: string }>(
    `update identity.auth_sessions
     set expires_at = now() + interval '12 hours'
     where id = $1 and revoked_at is null and expires_at > now()
     returning user_id`,
    [sessionId],
  )
  const userId = result.rows[0]?.user_id
  if (!userId) return null
  const user = await readUser(pool, userId)
  return user ? { sessionId, sessionStartedAt: Math.floor(Date.now() / 1000), user } : null
}

export async function revokeOtherSessions(
  pool: Pool,
  userId: string,
  keepSessionId: string,
): Promise<void> {
  await pool.query(
    `update identity.auth_sessions set revoked_at = now()
     where user_id = $1 and id <> $2 and revoked_at is null`,
    [userId, keepSessionId],
  )
}

export async function updatePassword(pool: Pool, userId: string, password: string): Promise<void> {
  await pool.query(
    'update identity.users set password_hash = $2, updated_at = now() where id = $1',
    [userId, await hashPassword(password)],
  )
}

export async function requestAuthToken(
  pool: Pool,
  emailInput: string,
  type: 'signup' | 'email' | 'recovery',
): Promise<{ email: string; token: string } | null> {
  const email = normalizeEmail(emailInput)
  const result = await pool.query<{ id: string }>(
    `select id from identity.users where email = $1`,
    [email],
  )
  const userId = result.rows[0]?.id
  if (!userId) return null
  const token = randomBytes(32).toString('base64url')
  const tokenHash = hashToken(token)
  await pool.query(
    `insert into identity.auth_tokens (token_hash, user_id, token_type, expires_at)
     values ($1, $2, $3, now() + $4::interval)`,
    [tokenHash, userId, type, type === 'recovery' ? '30 minutes' : '1 hour'],
  )
  return { email, token }
}

export async function consumeAuthToken(
  pool: Pool,
  token: string,
  type: 'signup' | 'email' | 'recovery',
): Promise<AuthSession> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const tokenResult = await client.query<{ user_id: string }>(
      `select user_id from identity.auth_tokens
       where token_hash = $1 and token_type = $2 and consumed_at is null and expires_at > now()
       for update`,
      [hashToken(token), type],
    )
    const userId = tokenResult.rows[0]?.user_id
    if (!userId) {
      await client.query('rollback')
      throw new HttpError(
        400,
        'VERIFICATION_INVALID',
        'The verification link is invalid or expired.',
      )
    }
    await client.query(
      'update identity.auth_tokens set consumed_at = now() where token_hash = $1',
      [hashToken(token)],
    )
    if (type === 'signup' || type === 'email' || type === 'recovery') {
      await client.query(
        'update identity.users set email_verified = true, updated_at = now() where id = $1',
        [userId],
      )
    }
    await client.query('commit')
    return createSession(pool, userId)
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export async function readUser(pool: Pool, userId: string): Promise<IdentityUser | null> {
  const result = await pool.query<{
    id: string
    email: string
    display_name: string | null
  }>(
    `select u.id, u.email, p.display_name
     from identity.users u left join identity.profiles p on p.id = u.id
     where u.id = $1 and u.email_verified`,
    [userId],
  )
  const user = result.rows[0]
  return user ? { id: user.id, email: user.email, displayName: user.display_name } : null
}

async function createUserRecords(
  client: PoolClient,
  userId: string,
  displayName: string | null,
): Promise<void> {
  await client.query('insert into identity.profiles (id, display_name) values ($1, $2)', [
    userId,
    displayName,
  ])
  await client.query('insert into identity.membership_accounts (user_id) values ($1)', [userId])
}

async function issueAuthToken(
  client: PoolClient,
  userId: string,
  type: 'signup' | 'email' | 'recovery',
  lifetimeSeconds: number,
): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await client.query(
    `insert into identity.auth_tokens (token_hash, user_id, token_type, expires_at)
     values ($1, $2, $3, now() + ($4 * interval '1 second'))`,
    [hashToken(token), userId, type, lifetimeSeconds],
  )
  return token
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
}
