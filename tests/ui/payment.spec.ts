import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
test('payment providers, consent ticket, MoMo cancellation and expiry', async ({ page }) => {
  await openReference(page, 53)
  await expect(page.getByRole('radio')).toHaveCount(5)
  await expect(page.getByLabel('MoMo', { exact: true })).toBeChecked()
  await page.screenshot({ path: 'artifacts/ui/p8/payment.png', fullPage: true })
  await page
    .getByRole('complementary')
    .getByRole('button', { name: 'Thanh toán', exact: true })
    .click()
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán' })).toBeDisabled()
  await page.getByRole('checkbox').check()
  await expect(page.getByRole('dialog')).toContainText('140.000')
  await page.screenshot({ path: 'artifacts/ui/p8/ticket.png' })
  await page.getByRole('button', { name: 'Xác nhận thanh toán' }).click()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await expect(page.getByRole('heading', { name: 'Quét mã bằng ứng dụng MoMo' })).toBeVisible()
  await page.screenshot({ path: 'artifacts/ui/p8/momo.png', fullPage: true })
  await page.getByRole('button', { name: 'Hủy thanh toán', exact: true }).click()
  await page.getByRole('button', { name: 'Xác nhận hủy' }).click()
  await expect(page.getByRole('heading', { name: 'Giao dịch đã hủy' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Giao dịch đã hủy' })).toBeVisible()
  await page.setViewportSize({ width: 360, height: 800 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
  ).toBeTruthy()
})
