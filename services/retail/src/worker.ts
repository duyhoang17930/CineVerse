import type { Pool } from '@cineverse/database'
import { writeLog } from '@cineverse/http'
import { expireRetailOrders } from './repository.js'

export function startRetailExpiryWorker(pool: Pool): () => Promise<void> {
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    if (running || stopped) return
    running = true
    try {
      const expired = await expireRetailOrders(pool)
      if (expired > 0) writeLog({ level: 'info', event: 'retail.orders_expired', count: expired })
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'retail.expiry_worker_failed',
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
