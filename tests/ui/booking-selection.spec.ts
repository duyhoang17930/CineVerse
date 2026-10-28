import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'

for (const id of [46, 47, 50])
  test(`selection reference ${id} has the captured panel and summary`, async ({ page }) => {
    await openReference(page, id)
    const panels = page.locator('main section h2 button')
    await expect(panels).toHaveCount(3)
    await expect(panels.nth(id === 46 ? 0 : id === 47 ? 1 : 2)).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expect(page.getByTestId('order-total')).toHaveText('0 ₫')
    if (id === 46) {
      await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeDisabled()
      await expect(page.locator('[aria-label="Khu vực"] button')).toHaveCount(13)
    }
    if (id === 50)
      await expect(page.getByRole('button', { name: '22:30', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    await page.screenshot({ path: `artifacts/ui/p5/selection-${id}.png`, fullPage: true })
    await page.setViewportSize({ width: 360, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
  })

test('invalid storage and skipped prerequisites recover; selection resets downstream state', async ({
  page,
}) => {
  await page.addInitScript(() => sessionStorage.setItem('cine-booking', '{"seats":"bad"}'))
  await page.goto('/booking?step=payment')
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Đà Nẵng', exact: true }).click()
  await page.getByRole('button', { name: 'Án Mạng Karaoke', exact: true }).click()
  await page.getByRole('button', { name: '22:30', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Chọn vị trí - Đà Nẵng' }).click()
  await page.getByRole('button', { name: 'Hà Nội', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tiếp tục', exact: true })).toBeDisabled()
  await expect(page.locator('[aria-label="Thông tin vé"]')).not.toContainText('Coop Đà Nẵng')
})
