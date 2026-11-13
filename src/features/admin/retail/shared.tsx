import { useCallback, useState } from 'react'
import type { AdminPermission } from '../../../api/admin'
import type {
  AdminRetailMovementReason,
  AdminRetailOrderStatus,
  AdminRetailPriceVersion,
} from '../../../api/admin-retail'
import { StatusBadge, formatMoney, statusColors, statusTone, type ChartDatum } from '../ui'

export interface RetailAbilities {
  read: boolean
  edit: boolean
  publish: boolean
  adjustStock: boolean
}

export function retailAbilities(permissions: AdminPermission[]): RetailAbilities {
  return {
    read: permissions.includes('retail.catalog.read'),
    edit: permissions.includes('retail.products.edit'),
    publish: permissions.includes('retail.products.publish'),
    adjustStock: permissions.includes('retail.inventory.adjust'),
  }
}

/** Draft changes need edit; changes that go live on a published product need publish. */
export function canChangeProduct(
  abilities: RetailAbilities,
  status: 'draft' | 'published' | 'archived',
): boolean {
  if (status === 'archived') return false
  return status === 'published' ? abilities.publish : abilities.edit
}

export const productStatusLabels = {
  draft: 'Bản nháp',
  published: 'Đã xuất bản',
  archived: 'Đã lưu trữ',
} as const

export const variantStatusLabels = { active: 'Đang bán', archived: 'Đã lưu trữ' } as const

export const stockLevelLabels = {
  in_stock: 'Còn hàng',
  low_stock: 'Sắp hết hàng',
  out_of_stock: 'Hết hàng',
} as const

export const priceStateLabels: Record<AdminRetailPriceVersion['state'], string> = {
  draft: 'Bản nháp',
  scheduled: 'Đã lên lịch',
  current: 'Đang áp dụng',
  expired: 'Hết hiệu lực',
  archived: 'Đã lưu trữ',
}
const priceStateTone: Record<AdminRetailPriceVersion['state'], string> = {
  draft: 'draft',
  scheduled: 'pending',
  current: 'active',
  expired: 'expired',
  archived: 'archived',
}

export const reasonLabels: Record<AdminRetailMovementReason, string> = {
  restock: 'Nhập thêm hàng',
  return: 'Khách trả hàng',
  damage: 'Hàng hư hỏng',
  loss: 'Thất lạc',
  correction: 'Điều chỉnh sai lệch',
  count: 'Kiểm kê',
}

export const orderStatusLabels: Record<AdminRetailOrderStatus, string> = {
  awaiting_payment: 'Chờ thanh toán',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn',
  paid: 'Đã thanh toán',
  fulfilled: 'Đã giao hàng',
  refund_pending: 'Chờ hoàn tiền',
  refunded: 'Đã hoàn tiền',
  reconciliation: 'Đang đối soát',
}

export const orderStatusOrder = Object.keys(orderStatusLabels) as AdminRetailOrderStatus[]

export function PriceStateBadge({ state }: { state: AdminRetailPriceVersion['state'] }) {
  return <StatusBadge status={priceStateTone[state]} label={priceStateLabels[state]} />
}

export function StockBadge({ level }: { level: keyof typeof stockLevelLabels }) {
  return (
    <StatusBadge status={level === 'in_stock' ? 'active' : level} label={stockLevelLabels[level]} />
  )
}

export function priceText(price: { amount: string; currency: string } | null | undefined) {
  return price ? formatMoney(price.amount, price.currency) : '—'
}

/** Chart datums with Vietnamese labels and reserved status colors. */
export function labelledDatums<K extends string>(
  counts: Record<K, number>,
  labels: Record<K, string>,
  order: K[],
): ChartDatum[] {
  return order.map((key) => ({
    label: labels[key],
    value: counts[key] ?? 0,
    color: statusColors[statusTone(key)],
  }))
}

function newKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `retail-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

/**
 * One Idempotency-Key per form session: retries of the same submit reuse it, and `rotate`
 * issues a fresh key after a success or when the form is reopened.
 */
export function useCommandKey() {
  const [key, setKey] = useState(newKey)
  const rotate = useCallback(() => setKey(newKey()), [])
  return { key, rotate }
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160)
}
