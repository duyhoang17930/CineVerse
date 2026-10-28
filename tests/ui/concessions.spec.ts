import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
test('seven source concessions, correct quantities, zero and back persistence', async ({
  page,
}) => {
  await openReference(page, 52)
  await expect(page.locator('main article')).toHaveCount(7)
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await expect(page.locator('main')).toContainText('Phù hợp 1 vé')
  await page.getByRole('button', { name: 'Giảm Combo 1 Big', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('50.000 ₫')
  await expect(page.getByRole('button', { name: 'Giảm Combo 1 Big', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Tăng Combo 3', exact: true }).click()
  await page.getByRole('button', { name: 'Tăng Combo 4', exact: true }).click()
  await page.getByRole('button', { name: 'Tăng Combo 1 Ovaltine', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('523.000 ₫')
  await page.reload()
  await expect(page.getByTestId('order-total')).toHaveText('523.000 ₫')
  await page.screenshot({ path: 'artifacts/ui/p7/concessions.png', fullPage: true })
  await page.setViewportSize({ width: 360, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page.getByRole('button', { name: /^H7 ·/ })).toHaveAttribute('aria-pressed', 'true')
})
