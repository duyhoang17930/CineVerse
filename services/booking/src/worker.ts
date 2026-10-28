import type { Pool } from '@cineverse/database'
import { writeLog } from '@cineverse/http'
import { expireDueHolds } from './repository.js'

export function startHoldExpiryWorker(pool: Pool): () => Promise<void> {
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    if (running || stopped) return
    running = true
    try {
      let expired: number
      do {
        expired = await expireDueHolds(pool, 100)
        if (expired) {
          writeLog({
            level: 'info',
            event: 'booking.holds_expired',
            count: expired,
          })
        }
      } while (expired === 100 && !stopped)
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'booking.hold_expiry_failed',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    if (!running && !stopped) activeSweep = sweep()
  }, 5000)
  timer.unref()
  activeSweep = sweep()

  return async () => {
    stopped = true
    clearInterval(timer)
    await activeSweep
  }
}
