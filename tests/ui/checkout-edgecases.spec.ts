import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
test('voucher validation, zero Stars and consent dialog keyboard containment', async ({ page }) => {
  await openReference(page, 53)
  await page.getByLabel('Mã khuyến mãi', { exact: true }).fill('INVALID')
  await page.getByRole('button', { name: 'Áp Dụng', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('không hợp lệ')
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.getByLabel('Mã khuyến mãi', { exact: true }).fill('CINE20')
  await page.getByRole('button', { name: 'Áp Dụng', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('120.000 ₫')
  await page.getByRole('button', { name: 'Gỡ mã', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.locator('summary').filter({ hasText: 'Bạn đang có 0 Stars' }).click()
  await expect(page.getByRole('button', { name: 'Sử dụng Stars' })).toBeDisabled()
  const pay = page
    .getByRole('complementary')
    .getByRole('button', { name: 'Thanh toán', exact: true })
  await pay.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBeTruthy()
  }
  await page.keyboard.press('Escape')
  await expect(pay).toBeFocused()
})
test('provider failure retry preserves order and tampered provider is rejected', async ({
  page,
}) => {
  await openReference(page, 2)
  await page.goto('/payment/momo?state=error')
  await expect(page.getByRole('button', { name: 'Thử lại', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await expect(page.getByLabel('MoMo', { exact: true })).toBeChecked()
  await page.evaluate(() => {
    const draft = JSON.parse(sessionStorage.getItem('cine-booking')!)
    draft.payment = 'untrusted-provider'
    sessionStorage.setItem('cine-booking', JSON.stringify(draft))
  })
  await page.goto('/payment/momo')
  await expect(page.getByRole('heading', { name: 'Chưa có đơn hàng thanh toán' })).toBeVisible()
})
