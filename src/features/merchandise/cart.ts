import { merchandise } from '../../fixtures/merchandise'
export type Cart = Record<string, number>
export function readCart(): Cart {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('cine-cart') || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, n]) =>
          merchandise.some((p) => p.id === id) && Number.isInteger(n) && n > 0 && n <= 20,
      ),
    )
  } catch {
    return {}
  }
}
export function saveCart(cart: Cart) {
  try {
    localStorage.setItem('cine-cart', JSON.stringify(cart))
  } catch {
    /* In-memory cart remains available. */
  }
}
export function changeCart(cart: Cart, id: string, delta: number): Cart {
  if (!merchandise.some((p) => p.id === id)) return cart
  const next = { ...cart }
  const n = Math.max(0, Math.min(20, (cart[id] || 0) + delta))
  if (n) next[id] = n
  else delete next[id]
  return next
}
