import type { Pool } from '@cineverse/database'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import { getMovieTitle } from './catalog-client.js'
import { readOwnedOrder } from './checkout-repository.js'
import { getCinemaSessionSummaries } from './cinema-client.js'
import type { BookingConfig } from './config.js'
import { sendIdentityTicketEmail } from './identity-client.js'

const maximumAttempts = 20

const payloadSchema = z.object({
  orderId: z.string().uuid(),
  userId: z.string().uuid(),
  starsEarned: z.number().int().min(0),
})

interface EmailEvent {
  id: string
  payload: unknown
  attempts: number
}

/** Emails confirmed tickets. Runs apart from the Stars worker so slow mail cannot delay Stars. */
export function startTicketEmailWorker(pool: Pool, config: BookingConfig): () => Promise<void> {
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    running = true
    try {
      while (!stopped) {
        const event = await claimNextEvent(pool)
        if (!event) break
        await processEvent(pool, config, event)
      }
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'booking.ticket_email_worker_failed',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    if (!running && !stopped) activeSweep = sweep()
  }, 2000)
  timer.unref()
  return async () => {
    stopped = true
    clearInterval(timer)
    await activeSweep
  }
}

async function claimNextEvent(pool: Pool): Promise<EmailEvent | null> {
  const claimed = await pool.query<EmailEvent>(
    'update booking.hold_events_outbox set attempts = attempts + 1, ' +
      "next_attempt_at = clock_timestamp() + interval '60 seconds' where id = (" +
      "select id from booking.hold_events_outbox where event_type = 'order.email' " +
      'and delivered_at is null and dead_lettered_at is null ' +
      'and next_attempt_at <= clock_timestamp() order by id for update skip locked limit 1' +
      ') returning id, payload, attempts',
  )
  return claimed.rows[0] ?? null
}

async function processEvent(pool: Pool, config: BookingConfig, event: EmailEvent): Promise<void> {
  try {
    await sendTicketEmail(pool, config, payloadSchema.parse(event.payload))
    await pool.query(
      'update booking.hold_events_outbox set delivered_at = clock_timestamp(), ' +
        'last_error_code = null where id = $1',
      [event.id],
    )
  } catch (error) {
    const code = (
      error instanceof HttpError ? error.code : error instanceof Error ? error.name : 'UnknownError'
    ).slice(0, 80)
    const final = event.attempts >= maximumAttempts
    await pool.query(
      final
        ? 'update booking.hold_events_outbox set dead_lettered_at = clock_timestamp(), ' +
            'last_error_code = $2 where id = $1'
        : 'update booking.hold_events_outbox set next_attempt_at = clock_timestamp() + ' +
            'make_interval(secs => least(300, 2 ^ least(attempts, 8))), ' +
            'last_error_code = $2 where id = $1',
      [event.id, code],
    )
    writeLog({
      level: final ? 'error' : 'warn',
      event: final ? 'booking.ticket_email_dead_lettered' : 'booking.ticket_email_retrying',
      outboxId: event.id,
      attempt: event.attempts,
      code,
    })
  }
}

async function sendTicketEmail(
  pool: Pool,
  config: BookingConfig,
  payload: z.infer<typeof payloadSchema>,
): Promise<void> {
  const order = await readOwnedOrder(pool, payload.orderId, payload.userId)
  if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The requested order was not found.')
  const sessions = await getCinemaSessionSummaries(config, [order.sessionId])
  const session = sessions.get(order.sessionId)
  if (!session) {
    throw new HttpError(503, 'CINEMA_UNAVAILABLE', 'Session details are temporarily unavailable.')
  }
  await sendIdentityTicketEmail(config, {
    userId: payload.userId,
    orderId: order.id,
    movieTitle: (await getMovieTitle(config, session.movieId)) ?? 'Vé xem phim',
    cinemaName: session.cinemaName,
    auditorium: session.auditoriumId,
    format: session.format,
    date: session.date,
    time: session.time,
    seats: order.seatIds,
    items: order.lines
      .filter((line) => line.kind === 'ticket' || line.kind === 'concession')
      .map((line) => ({ label: line.label, quantity: line.quantity })),
    totalAmount: order.totalAmount,
    currency: order.currency,
    starsEarned: payload.starsEarned,
  })
}
