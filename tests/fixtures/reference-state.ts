import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { BookingDraft } from '../../src/features/booking/model'

export const references = JSON.parse(
  readFileSync(new URL('./reference-routes.json', import.meta.url), 'utf8'),
) as { id: number; title: string; route: string }[]

// Capture IDs belong to test tooling, never production routes or domain entities.
export async function openReference(page: Page, id: number) {
  const reference = references.find((item) => item.id === id)
  if (!reference) throw new Error(`Unknown reference ${id}`)
  if (id === 2 || (id >= 46 && id !== 48 && id !== 49)) {
    const stage = id === 2 ? 54 : id
    const draft: BookingDraft = {
      version: 1,
      city: stage >= 47 ? 'Đà Nẵng' : '',
      movie: stage >= 50 ? 'an-mang-karaoke' : '',
      cinema: stage >= 50 ? 'coop-da-nang' : '',
      day: '27/10/2026',
      time: stage >= 50 ? '22:30' : '',
      seats: stage >= 51 ? ['H7'] : [],
      quantities: stage >= 52 ? { 'combo-1-big': 1 } : {},
      voucher: '',
      payment: 'MoMo',
      expires: 0,
      status: id === 2 ? 'pending' : 'draft',
    }
    await page.addInitScript(
      ({ draft, held }) => {
        // Seed once, allowing ordinary navigation/refresh to exercise persistence.
        if (sessionStorage.getItem('test-reference-seeded')) return
        sessionStorage.setItem('test-reference-seeded', '1')
        sessionStorage.setItem(
          'cine-booking',
          JSON.stringify({ ...draft, expires: held ? Date.now() + 600000 : 0 }),
        )
      },
      { draft, held: stage >= 51 },
    )
  }
  await page.goto(reference.route)
  if (id === 54) await page.getByRole('checkbox').check()
}
