import { expect, test } from '../fixtures/browser'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openReference, references } from '../fixtures/reference-state'
const files = JSON.parse(readFileSync('tests/fixtures/reference-routes.json', 'utf8')) as {
  id: number
  file: string
}[]
for (const reference of references)
  test('visual evidence ' + reference.id, async ({ page, browser }) => {
    test.setTimeout(60000)
    await page.clock.setFixedTime(new Date('2026-10-27T15:20:00+07:00'))
    const errors: string[] = []
    const requests: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (r.url().includes('ui_html') || r.url().includes('reference-ui.json'))
        requests.push(r.url())
    })
    await openReference(page, reference.id)
    await expect(page.locator('main h1').first()).toBeVisible()
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images).map((i) => i.decode().catch(() => undefined)))
    })
    for (const width of [1440, 1280]) {
      await page.setViewportSize({ width, height: 1000 })
      for (const [position, fraction] of [
        ['top', 0],
        ['middle', 0.5],
        ['bottom', 1],
      ] as const) {
        await page.evaluate(
          (f) =>
            window.scrollTo({
              top: f * (document.documentElement.scrollHeight - innerHeight),
              behavior: 'instant',
            }),
          fraction,
        )
        await page.screenshot({
          path: `artifacts/ui/p15/app-${reference.id}-${width}-${position}.png`,
        })
      }
    }
    for (const width of [768, 390, 360]) {
      await page.setViewportSize({ width, height: 844 })
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `reference ${reference.id} width ${width}`,
      ).toBeTruthy()
      await page.screenshot({ path: `artifacts/ui/p15/app-${reference.id}-${width}.png` })
    }
    expect(errors).toEqual([])
    expect(requests).toEqual([])
    const source = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    await source.route(/^https?:/, (r) => r.abort())
    await source.goto(
      pathToFileURL(resolve('requirements/ui_html', files.find((f) => f.id === reference.id)!.file))
        .href,
    )
    for (const width of [1440, 1280]) {
      await source.setViewportSize({ width, height: 1000 })
      for (const [position, fraction] of [
        ['top', 0],
        ['middle', 0.5],
        ['bottom', 1],
      ] as const) {
        await source.evaluate(
          (f) =>
            window.scrollTo({
              top: f * (document.documentElement.scrollHeight - innerHeight),
              behavior: 'instant',
            }),
          fraction,
        )
        await source.screenshot({
          path: `artifacts/ui/p15/source-${reference.id}-${width}-${position}.png`,
        })
      }
    }
    await source.close()
  })
test('runtime contains no snapshot renderer or captured payment payload', () => {
  for (const f of [
    'src/data/reference-ui.json',
    'src/features/reference.tsx',
    'src/data.ts',
    'src/components/EditorialContent.tsx',
  ])
    expect(existsSync(f), f).toBe(false)
  function check(dir: string) {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, f.name)
      if (f.isDirectory()) check(path)
      else if (/\.(tsx?|css)$/.test(f.name)) {
        const source = readFileSync(path, 'utf8')
        expect(source, path).not.toMatch(
          /reference-ui\.json|dangerouslySetInnerHTML|paymentcode-6d884cf3|assetFor\(/,
        )
      }
    }
  }
  check('src')
})
