import type { Pool, PoolClient } from 'pg'

export interface StaffCommandContext {
  actorId: string
  requestId: string
  permission: string
  reasonCode?: string
}

/** Runs a staff command in one transaction and binds verified audit context locally. */
export async function withStaffCommand<T>(
  pool: Pool,
  context: StaffCommandContext,
  command: (client: PoolClient) => Promise<T>,
): Promise<T> {
  if (!isUuid(context.actorId) || !isUuid(context.requestId)) {
    throw new Error('Staff commands require verified actor and request IDs')
  }
  if (!/^[a-z]+(?:\.[a-z_]+)+$/.test(context.permission)) {
    throw new Error('Staff commands require a valid permission name')
  }
  if (context.reasonCode && !/^[A-Za-z0-9._:-]{1,80}$/.test(context.reasonCode)) {
    throw new Error('Staff commands require a valid reason code')
  }

  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(
      `select
         set_config('cineverse.actor_id', $1, true),
         set_config('cineverse.request_id', $2, true),
         set_config('cineverse.permission', $3, true),
         set_config('cineverse.reason_code', $4, true)`,
      [context.actorId, context.requestId, context.permission, context.reasonCode ?? ''],
    )
    const result = await command(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback').catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
