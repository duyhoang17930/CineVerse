import { expect, test } from '../fixtures/browser'
test('recruitment is isolated and matches the captured job list', async ({ page }) => {
  await page.goto('/careers')
  await expect(page.getByTestId('career-job')).toHaveCount(6)
  await expect(page.getByRole('link', { name: 'Về Galaxy Cinema' })).toBeVisible()
  await page.screenshot({ path: 'artifacts/ui/p14/careers.png', fullPage: true })
  await page.getByRole('button', { name: 'Nộp hồ sơ', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('không thu thập')
  await page.keyboard.press('Escape')
  await page.getByLabel('Vị trí', { exact: true }).selectOption('Bến Tre')
  await page.getByRole('button', { name: '⌕ Tìm kiếm', exact: true }).click()
  await expect(page.getByTestId('career-job')).toHaveCount(1)
  await page
    .getByRole('navigation', { name: 'Phân trang tuyển dụng' })
    .getByRole('button', { name: '2', exact: true })
    .click()
  await expect(page.getByRole('status')).toContainText('chưa có dữ liệu')
  await page.setViewportSize({ width: 360, height: 800 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy()
  await page.getByRole('link', { name: 'Về Galaxy Cinema' }).click()
  await expect(page.getByRole('heading', { name: 'Featured jobs' })).toHaveCount(0)
  await expect(page.locator('.hero-track')).toBeVisible()
})
