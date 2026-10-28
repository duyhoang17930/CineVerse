import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
for (const [id, count, venues] of [
  [28, 15, 0],
  [29, 12, 2],
  [30, 15, 6],
  [31, 8, 6],
  [32, 7, 2],
])
  test('experience ' + id, async ({ page }) => {
    await openReference(page, id)
    const gallery = page
      .getByRole('region')
      .filter({ has: page.getByRole('button', { name: 'Phóng to hình ảnh' }) })
    await expect(gallery.getByRole('button', { name: /^Ảnh \d+$/ })).toHaveCount(count)
    await expect(page.getByTestId('participating-venue')).toHaveCount(venues)
    if (venues) await expect(page.getByTestId('amenity-benefit')).toHaveCount(3)
    await page.screenshot({ path: `artifacts/ui/p10/experience-${id}.png`, fullPage: true })
    await gallery.getByRole('button', { name: 'Ảnh ' + count, exact: true }).click()
    await expect(
      gallery.getByRole('button', { name: 'Ảnh ' + count, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
test('U22 spotlight and dependent venue pricing', async ({ page }) => {
  await openReference(page, 9)
  await expect(page.getByRole('button', { name: 'Đóng hướng dẫn khu vực' })).toBeVisible()
  await page.screenshot({ path: 'artifacts/ui/p10/u22-guided.png' })
  await page.getByRole('button', { name: 'Chọn khu vực để bắt đầu' }).click()
  await page.getByLabel('Khu vực U22').selectOption('Đà Nẵng')
  await expect(page.getByLabel('Rạp U22')).toHaveValue('aeon-mall-thanh-khe')
  await expect(page.locator('main')).toContainText('Không áp dụng mua online.')
  await expect(page.locator('main')).toContainText('Bảng giá U22 tại rạp này đang cập nhật')
  await page.setViewportSize({ width: 360, height: 800 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy()
})
