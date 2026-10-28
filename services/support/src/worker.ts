import type { Pool } from '@cineverse/database'
import { writeLog } from '@cineverse/http'
import { purgeExpiredSupportCases } from './repository.js'

export function startSupportRetentionWorker(pool: Pool): () => Promise<void> {
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    if (running || stopped) return
    running = true
    try {
      const purged = await purgeExpiredSupportCases(pool)
      if (purged) writeLog({ level: 'info', event: 'support.cases_purged', count: purged })
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'support.retention_worker_failed',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    if (!running && !stopped) activeSweep = sweep()
  }, 60_000)
  timer.unref()
  activeSweep = sweep()
  return async () => {
    stopped = true
    clearInterval(timer)
    await activeSweep
  }
}
