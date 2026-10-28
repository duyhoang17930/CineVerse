import { expect, test } from '../fixtures/browser'
import { openReference } from '../fixtures/reference-state'
for (const id of [1, 7, 10, 11, 12, 13, 19, 20, 22, 26, 36, 37, 39, 43])
  test('support reference ' + id, async ({ page }) => {
    await openReference(page, id)
    await expect(page.locator('main h1').first()).toBeVisible()
    if ([1, 36, 37, 39].includes(id))
      await expect(page.locator('.policy-copy h2')).toHaveCount(id === 1 ? 10 : 9)
    if (id === 20) {
      await expect(page.getByTestId('faq')).toHaveCount(10)
      for (const faq of await page.getByTestId('faq').all()) {
        await faq.getByRole('button').click()
        await expect(faq.locator('.authored-prose')).toBeVisible()
        expect((await faq.innerText()).length).toBeGreaterThan(100)
      }
    }
    if (id === 22) await expect(page.locator('main .grid.grid-cols-2 > a')).toHaveCount(9)
    if (id === 7) await expect(page.locator('h1')).toContainText('0 Kết quả')
    await page.screenshot({ path: `artifacts/ui/p13/reference-${id}.png`, fullPage: true })
    await page.setViewportSize({ width: 360, height: 800 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  })
test('feedback validates and reports a local demo', async ({ page }) => {
  await page.goto('/feedback')
  await page.getByRole('button', { name: 'Gửi góp ý' }).click()
  await expect(page.locator('input:invalid').first()).toBeVisible()
  await page.getByLabel('Họ và tên').fill('Demo User')
  await page.getByLabel('Email', { exact: true }).fill('demo@example.test')
  await page.getByLabel('Số điện thoại').fill('0900000000')
  await page.getByLabel('Nội dung', { exact: true }).fill('Kiểm tra biểu mẫu demo')
  await page.getByRole('button', { name: 'Gửi góp ý' }).click()
  await expect(page.getByRole('status')).toContainText('chưa được gửi')
})
test('normal search uses cinema catalog', async ({ page }) => {
  await page.goto('/search?q=Karaoke')
  await expect(page.locator('h1')).toContainText('1 Kết quả')
})
