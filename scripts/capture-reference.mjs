import { chromium } from '@playwright/test'
import { readFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const inventory = JSON.parse(await readFile('plans/reference_inventory.json', 'utf8'))
await mkdir('artifacts/ui', { recursive: true })
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
await page.route(/^https?:/, route => route.abort())
for (const index of process.argv.slice(2).map(Number)) {
  await page.goto(pathToFileURL(resolve('requirements/ui_html', inventory[index].file)).href)
  await page.screenshot({ path: `artifacts/ui/reference-${index}.png`, fullPage: false })
}
await browser.close()
