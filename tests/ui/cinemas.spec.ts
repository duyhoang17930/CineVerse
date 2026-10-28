import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
for (const [id, count] of [
  [23, 4],
  [24, 5],
  [25, 4],
])
  test('cinema reference ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.getByTestId('cinema-movie')).toHaveCount(count)
    await expect(page.getByRole('heading', { name: 'Giá vé', exact: true })).toBeVisible()
    await page.screenshot({ path: `artifacts/ui/p9/cinema-${id}.png`, fullPage: true })
    await page.getByRole('button', { name: 'Án Mạng Karaoke', exact: true }).click()
    await expect(page.getByRole('link', { name: /^2[23]:\d\d$/ }).first()).toHaveAttribute(
      'href',
      /cinema=/,
    )
    await page.getByRole('button', { name: /Thứ Tư/ }).click()
    await expect(page.getByRole('status')).toContainText('Chưa có suất chiếu')
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
test('cinema navigation and missing venue', async ({ page }) => {
  await page.goto('/cinemas/nguyen-du')
  await page.getByLabel('Thành phố', { exact: true }).selectOption('Đà Nẵng')
  await expect(page).toHaveURL(/aeon-mall-thanh-khe/)
  await page.goto('/cinemas/unknown')
  await expect(page.getByRole('heading', { name: 'Thông tin rạp đang cập nhật' })).toBeVisible()
})
