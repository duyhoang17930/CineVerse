import { expect, test } from '../fixtures/browser'
import { existsSync } from 'node:fs'
import { resolveRoute, layoutFor } from '../../src/app/routes'
import { artwork } from '../../src/assets/catalog'
import { homeMovies, nowShowing, bookingCatalog } from '../../src/fixtures/movies'
import { capturedTicket, concessions, sessions } from '../../src/fixtures/booking'
import { createCinemaServices } from '../../src/services/mock/catalog'

test('root belongs to cinema; recruitment and provider layouts are isolated', async ({ page }) => {
  expect(resolveRoute('/')).toEqual({ pathname: '/', search: '' })
  expect(layoutFor('/')).toBe('cinema')
  expect(layoutFor('/careers')).toBe('careers')
  expect(layoutFor('/payment/momo')).toBe('payment')
  expect(resolveRoute('/dat-ve/an-mang-karaoke/', '?city=DaNang')).toEqual({
    pathname: '/movies/an-mang-karaoke',
    search: '?city=DaNang',
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Phim', exact: true })).toBeVisible()
  await expect(page.getByLabel('Phim mua nhanh')).toBeVisible()
  await expect(page.locator('main')).not.toContainText('Main Menu')
  for (const width of [1440, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBeTruthy()
  }
})

test('reviewed records preserve artwork slots, counts, and captured quote', () => {
  expect(homeMovies).toHaveLength(8)
  expect(nowShowing).toHaveLength(16)
  expect(new Set(bookingCatalog.map((movie) => movie.slug)).size).toBe(19)
  expect(homeMovies[0].artwork.poster).not.toBe(homeMovies[0].artwork.landscape)
  for (const path of Object.values(artwork)) expect(existsSync('public' + path), path).toBe(true)
  expect(concessions.map((item) => item.price)).toEqual([
    90000, 110000, 129000, 109000, 149000, 229000, 95000,
  ])
  expect(concessions.map((item) => item.name)).toEqual([
    'Combo 1 Big',
    'Combo 1 Big Extra',
    'Combo 2 Big Extra',
    'Combo 2 Big',
    'Combo 3',
    'Combo 4',
    'Combo 1 Ovaltine',
  ])
  expect(capturedTicket.price + concessions[0].price).toBe(140000)
  expect(sessions.find((session) => session.id === capturedTicket.sessionId)).toMatchObject({
    cinemaId: 'coop-da-nang',
    time: '22:30',
    auditoriumId: 'RAP 7',
  })
})

test('service ports expose ready, empty, error and delayed responses', async () => {
  expect(await createCinemaServices().catalog.getBySlug('missing')).toBeNull()
  expect(await createCinemaServices('empty').catalog.list()).toEqual([])
  await expect(createCinemaServices('error').catalog.list()).rejects.toThrow('Không thể tải')
  const delayed = createCinemaServices('loading', 20).catalog.list()
  expect(await Promise.race([delayed.then(() => 'ready'), Promise.resolve('pending')])).toBe(
    'pending',
  )
  expect(await delayed).toHaveLength(16)
  expect(
    await createCinemaServices().scheduling.list('an-mang-karaoke', 'coop-da-nang', '27/10/2026'),
  ).toHaveLength(4)
  expect(
    await createCinemaServices().scheduling.list('unknown', 'coop-da-nang', '27/10/2026'),
  ).toEqual([])
})
