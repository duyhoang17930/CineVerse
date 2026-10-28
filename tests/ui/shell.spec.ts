import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'

test('cinema shell adapts, menus work with keyboard, dialog restores focus', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('summary').first()
  await menu.focus()
  await page.keyboard.press('Enter')
  await expect(
    page
      .getByRole('navigation', { name: 'Điều hướng chính' })
      .getByRole('link', { name: 'Đang chiếu', exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  const login = page.getByRole('button', { name: 'Đăng nhập', exact: true })
  await login.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(login).toBeFocused()
  for (const width of [1440, 1280, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    )
    await page.screenshot({ path: `artifacts/ui/p2/home-${width}.png`, fullPage: true })
  }
  await page.getByRole('button', { name: 'Mở menu' }).click()
  await expect(page.getByRole('navigation', { name: 'Điều hướng di động' })).toBeVisible()
})

test('checkout uses compact header and cancellation can be dismissed', async ({ page }) => {
  await openReference(page, 52)
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveCount(0)
  const cancel = page.locator('header').getByRole('button', { name: 'Huỷ giao dịch' })
  await cancel.click()
  await expect(page.getByRole('dialog')).toContainText('Huỷ giao dịch?')
  await page.keyboard.press('Escape')
  await expect(cancel).toBeFocused()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.screenshot({ path: 'artifacts/ui/p2/checkout.png', fullPage: true })
})
