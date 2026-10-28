import { expect, test } from '../fixtures/browser'
import { auditoriumSeats } from '../../src/fixtures/auditorium'
import { toggleSeatGroup } from '../../src/domain/seating'
import { openReference } from '../fixtures/reference-state'

test('reviewed auditorium coordinates and atomic selection obey capacity', () => {
  expect(auditoriumSeats).toHaveLength(141)
  expect(auditoriumSeats.find((s) => s.id === 'H7')).toMatchObject({
    column: 7,
    sold: false,
    type: 'single',
  })
  expect(auditoriumSeats.find((s) => s.id === 'J12')).toMatchObject({ column: 4 })
  expect(auditoriumSeats.filter((s) => s.sold)).toHaveLength(26)
  const group = {
    id: 'example',
    row: 'X',
    column: 0,
    places: ['X1', 'X2', 'X3'],
    type: 'triple' as const,
    sold: false,
  }
  expect(toggleSeatGroup([], group)).toEqual(['X1', 'X2', 'X3'])
  expect(toggleSeatGroup(['X1', 'X2', 'X3'], group)).toEqual([])
  expect(toggleSeatGroup(['A1', 'A2', 'A3', 'A4', 'A5', 'A6'], group)).toBeNull()
  expect(toggleSeatGroup([], { ...group, sold: true })).toBeNull()
})
test('H7, sold seats, eight-place limit, refresh and changed session', async ({ page }) => {
  await openReference(page, 51)
  await expect(page.getByTestId('order-total')).toHaveText('50.000 ₫')
  await expect(page.getByRole('button', { name: /^H6 ·/ })).toBeDisabled()
  for (const id of ['H8', 'H9', 'H10', 'H11', 'H12', 'H4', 'H3'])
    await page.getByRole('button', { name: new RegExp('^' + id + ' ·') }).click()
  await page.getByRole('button', { name: /^H2 ·/ }).click()
  await expect(page.getByRole('alert')).toContainText('tối đa 8 ghế')
  await page.reload()
  await expect(page.getByRole('button', { name: /^H7 ·/ })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: 'artifacts/ui/p6/seats.png', fullPage: true })
  await page.setViewportSize({ width: 360, height: 800 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  )
  await page.getByRole('button', { name: '23:00', exact: true }).click()
  await expect(page.getByTestId('order-total')).toHaveText('0 ₫')
})
