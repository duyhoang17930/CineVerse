import { expect, test } from '../fixtures/browser'

test('active detail has source metadata and venue-specific sessions', async ({ page }) => {
  await page.goto('/movies/an-mang-karaoke')
  await expect(page.getByRole('heading', { name: 'Án Mạng Karaoke', exact: true })).toBeVisible()
  await expect(page.locator('main')).toContainText('Quỳnh Lý')
  await expect(page.locator('main')).toContainText('(154 votes)')
  await page.getByLabel('Khu vực lịch chiếu').selectOption('Đà Nẵng')
  await expect(page.locator('main').getByRole('link', { name: '22:15', exact: true })).toHaveCount(
    1,
  )
  await expect(page.locator('main').getByRole('link', { name: '22:30', exact: true })).toHaveCount(
    1,
  )
  await page.screenshot({ path: 'artifacts/ui/p4/active.png', fullPage: true })
  await page.getByRole('link', { name: '22:30', exact: true }).click()
  await expect(page).toHaveURL(/cinema=coop-da-nang/)
})

test('archive keeps stills and credits without current sessions; unknown detail is honest', async ({
  page,
}) => {
  await page.goto('/movies/cua-lai-vo-bau')
  await expect(page.locator('main')).toContainText('NT Studio')
  await expect(page.locator('main')).toContainText('102 Phút')
  await expect(page.getByRole('heading', { name: 'Lịch chiếu' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Phóng to hình trong phim/ })).toHaveCount(4)
  await page.getByRole('button', { name: 'Phóng to hình trong phim 1' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.screenshot({ path: 'artifacts/ui/p4/archive.png', fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  )
  await page.goto('/movies/not-a-film')
  await expect(page.getByRole('heading', { name: 'Không tìm thấy phim' })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Án Mạng Karaoke')
})
