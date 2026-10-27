import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const snapshots = JSON.parse(readFileSync('src/data/snapshot-routes.json', 'utf8')) as {
  id: number
  title: string
}[]

for (const snapshot of snapshots) {
  test(`snapshot ${snapshot.id}: ${snapshot.title}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/reference/' + snapshot.id)
    await expect(page.locator('main')).toBeVisible()
    await expect(page.locator('main h1').first()).toBeVisible()
    await expect(page.locator('main')).not.toContainText('Trang này đang lạc trong rạp')
    await expect(page.locator('main')).not.toContainText('Chưa có thông tin phim')
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    const broken = await page
      .locator('img')
      .evaluateAll((images) =>
        images.filter((img) => img.complete && !img.naturalWidth).map((img) => img.src),
      )
    expect(broken).toEqual([])
    expect(errors).toEqual([])
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(100)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBeTruthy()
  })
}

test('booking selection, refresh, totals, confirmation and provider return', async ({ page }) => {
  await page.goto('/booking')
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Vui lòng chọn')
  await page.getByLabel('Khu vực', { exact: true }).selectOption('Đà Nẵng')
  await page.getByRole('button', { name: 'Án Mạng Karaoke', exact: true }).click()
  await page.getByRole('button', { name: '22:30', exact: true }).last().click()
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await page.getByRole('button', { name: /^H7 ·/ }).click()
  await expect(page.getByTestId('order-total')).toHaveText('50.000 ₫')
  await page.reload()
  await expect(page.getByRole('button', { name: /^H7 ·/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await page.getByRole('button', { name: 'Tăng Combo 1 Big', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click()
  await page.getByLabel('VNPAY', { exact: true }).check()
  await page.getByRole('button', { name: 'Thanh toán', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xác nhận thanh toán' })).toBeDisabled()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Xác nhận thanh toán' }).click()
  await expect(page).toHaveURL(/payment\/preview/)
  await expect(page.getByRole('heading', { name: 'Thanh toán qua VNPAY' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại đơn hàng' }).click()
  await expect(page.getByLabel('VNPAY', { exact: true })).toBeChecked()
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.goBack()
  await expect(page).toHaveURL(/payment\/preview/)
})

test('cart persists quantities and can remove products', async ({ page }) => {
  await page.goto('/cinetag/movie-verse')
  await page.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /^Tăng / }).click()
  await dialog.getByRole('button', { name: 'Đóng hộp thoại' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Giỏ hàng (2)' }).click()
  await dialog.getByRole('button', { name: 'Xóa', exact: true }).click()
  await expect(dialog).toContainText('Giỏ hàng đang trống')
})

test('gallery advances, zoom dialog closes with Escape', async ({ page }) => {
  await page.goto('/reference/28')
  const gallery = page.getByRole('region', { name: 'Galaxy Parc Mall', exact: true })
  await expect(gallery.getByRole('button', { name: /^Ảnh \d+$/ })).toHaveCount(15)
  await gallery.getByRole('button', { name: 'Ảnh tiếp theo' }).click()
  await expect(gallery.getByRole('button', { name: 'Ảnh 2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await gallery.getByRole('button', { name: 'Phóng to hình ảnh' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('expired hold requires selecting the session again', async ({ page }) => {
  await page.goto('/reference/53')
  await expect(page.getByTestId('order-total')).toHaveText('140.000 ₫')
  await page.evaluate(() => {
    const draft = JSON.parse(sessionStorage.getItem('cine-booking')!)
    draft.expires = Date.now() - 1000
    sessionStorage.setItem('cine-booking', JSON.stringify(draft))
  })
  await page.goto('/booking?step=payment')
  await expect(page.getByRole('dialog')).toContainText('Hết thời gian giữ ghế')
  await page.getByRole('button', { name: 'Chọn lại suất chiếu' }).click()
  await expect(page.getByTestId('order-total')).toHaveText('0 ₫')
})
