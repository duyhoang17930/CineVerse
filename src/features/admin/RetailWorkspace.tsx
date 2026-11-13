import type { AdminPermission } from '../../api/admin'
import { RetailListPage } from './retail/RetailListPage'
import { RetailProductPage } from './retail/RetailProductPage'
import { retailAbilities } from './retail/shared'
import { EmptyState } from './ui'

/**
 * CineTag (Retail) staff workspace.
 *
 * `/admin/retail/products` shows the summary strip and Products / Low stock / Orders tabs;
 * `/admin/retail/products/:slug` shows one product (any status) with variants, price history,
 * stock movements, and permission-gated commands.
 */
export function RetailWorkspace({
  slug,
  permissions = ['retail.catalog.read'],
}: {
  slug?: string
  permissions?: AdminPermission[]
}) {
  const abilities = retailAbilities(permissions)
  if (!abilities.read) {
    return (
      <EmptyState
        title="Không có quyền xem CineTag"
        body="Tài khoản cần quyền retail.catalog.read để xem sản phẩm và tồn kho."
      />
    )
  }
  return slug ? (
    <RetailProductPage slug={slug} abilities={abilities} />
  ) : (
    <RetailListPage abilities={abilities} />
  )
}
