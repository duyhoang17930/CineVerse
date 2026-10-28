import { expect, test } from '../fixtures/browser'

test('home carousel, poster overlays, editorial tabs and quick booking', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.movie-poster')).toHaveCount(8)
  await expect(page.locator('.hero-current')).toHaveAttribute('alt', 'SEVENTEEN World Tour [New_]')
  await page.getByRole('button', { name: 'Banner tiếp theo' }).click()
  await expect(page.locator('.hero-current')).toHaveAttribute(
    'alt',
    "ENHYPEN World Tour 'Blood Saga'",
  )
  await page.getByRole('button', { name: 'Banner 1', exact: true }).click()
  await page.locator('.movie-poster').first().getByRole('button', { name: 'Trailer' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('chưa có')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Blog điện ảnh', exact: true }).click()
  await expect(page.locator('main')).toContainText('Shang Chi And The Ten Rings')
  await page.getByRole('button', { name: 'Bình luận phim', exact: true }).click()
  await page.getByLabel('Phim mua nhanh', { exact: true }).selectOption('an-mang-karaoke')
  await page.getByLabel('Rạp mua nhanh', { exact: true }).selectOption('coop-da-nang')
  await page.getByLabel('Ngày mua nhanh', { exact: true }).selectOption('27/10/2026')
  await page.getByLabel('Suất mua nhanh', { exact: true }).selectOption('coop-20261027-2230')
  await page.screenshot({ path: 'artifacts/ui/p3/home-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Mua vé nhanh', exact: true }).click()
  await expect(page).toHaveURL(/cinema=coop-da-nang/)
  await expect(page.locator('main')).toContainText('22:30')
})

test('complete shelves and below-fold content remain readable on mobile', async ({ page }) => {
  for (const [route, count, title] of [
    ['now-showing', 16, 'Phim Đang Chiếu'],
    ['coming-soon', 28, 'Phim Sắp Chiếu'],
    ['imax', 5, 'Phim IMAX'],
  ] as const) {
    await page.goto('/movies/' + route)
    await expect(page.locator('.movie-poster')).toHaveCount(count)
    await expect(page.locator('.listing-copy')).toContainText(title)
    await page.screenshot({ path: `artifacts/ui/p3/${route}.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    const broken = await page
      .locator('.movie-poster img')
      .evaluateAll((imgs) =>
        imgs
          .filter((img) => !(img as HTMLImageElement).naturalWidth)
          .map((img) => (img as HTMLImageElement).src),
      )
    expect(broken).toEqual([])
    await page.setViewportSize({ width: 1440, height: 1000 })
  }
})
