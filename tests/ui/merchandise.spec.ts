import { expect, test } from '../fixtures/browser'
import { merchandise } from '../../src/fixtures/merchandise'
import { openReference } from '../fixtures/reference-state'
test('reviewed merchandise has unique records and exact prices', () => {
  expect(merchandise).toHaveLength(24)
  expect(new Set(merchandise.map((p) => p.id)).size).toBe(24)
  expect(merchandise.some((p) => p.image.includes('galaxy-cinema'))).toBe(false)
  expect(merchandise.filter((p) => p.category === 'movie-verse').map((p) => p.price)).toEqual([
    179000, 179000, 179000, 179000, 179000, 179000, 179000, 179000, 199000, 199000, 249000,
  ])
  expect(merchandise.filter((p) => p.category === 'fan-wibu').map((p) => p.price)).toEqual([
    65000, 129000, 249000, 199000, 140000, 190000,
  ])
})
for (const [id, count] of [
  [14, 11],
  [15, 6],
  [16, 2],
  [17, 1],
  [18, 4],
])
  test('merchandise reference ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.getByTestId('merchandise')).toHaveCount(count)
    await expect(page.getByRole('button', { name: 'Mua ngay', exact: true })).toHaveCount(count)
    await page.screenshot({ path: `artifacts/ui/p11/category-${id}.png`, fullPage: true })
    await page.getByRole('button', { name: 'Mua ngay', exact: true }).first().click()
    await expect(page.getByRole('dialog')).toContainText('Dịch vụ đặt mua chưa được kết nối')
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
