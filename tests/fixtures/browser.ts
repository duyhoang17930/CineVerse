import { test as base, expect } from '@playwright/test'
import { existsSync } from 'node:fs'
import { resolve, sep } from 'node:path'

// Serve the production build through Playwright's local transport. Each test still
// gets an isolated browser context and real origin/storage, without consuming the
// host's scarce ephemeral TCP ports for hundreds of image/font requests.
export const test = base.extend({
  context: async ({ context }, use) => {
    const root = resolve('dist')
    await context.route('http://[::1]:4173/**', async (route) => {
      const pathname = decodeURIComponent(new URL(route.request().url()).pathname)
      const file = resolve(root, '.' + pathname)
      if (file !== root && !file.startsWith(root + sep)) {
        await route.fulfill({ status: 403, body: 'Forbidden' })
        return
      }
      if (file !== root && existsSync(file)) {
        await route.fulfill({ path: file })
      } else if (pathname.startsWith('/assets/')) {
        await route.fulfill({ status: 404, body: 'Asset not found' })
      } else {
        await route.fulfill({ path: resolve(root, 'index.html') })
      }
    })
    await use(context)
  },
})
export { expect }
