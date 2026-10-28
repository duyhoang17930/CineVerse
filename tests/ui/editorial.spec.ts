import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
for (const id of [0, 3, 4, 5, 33, 40])
  test('editorial directory ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.getByTestId('editorial-row')).toHaveCount(15)
    await expect(
      page
        .getByTestId('editorial-row')
        .first()
        .getByLabel(/lượt xem/),
    ).toBeVisible()
    await page.screenshot({ path: `artifacts/ui/p12/directory-${id}.png`, fullPage: true })
    await page
      .getByRole('navigation', { name: 'Phân trang' })
      .getByRole('button', { name: '2', exact: true })
      .click()
    await expect(page.getByRole('status')).toContainText('Trang này chưa có dữ liệu')
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
for (const [id, count] of [
  [21, 5],
  [41, 16],
])
  test('profile credits ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.getByTestId('film-credit')).toHaveCount(count)
    await expect(page.locator('main')).toContainText(id === 21 ? '168 cm' : 'Trọng Thoại')
    await page.screenshot({ path: `artifacts/ui/p12/person-${id}.png`, fullPage: true })
  })
for (const [id, figures] of [
  [45, 3],
  [38, 3],
  [34, 5],
])
  test('authored article ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.locator('.authored-prose figure')).toHaveCount(figures)
    await page.screenshot({ path: `artifacts/ui/p12/article-${id}.png`, fullPage: true })
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
