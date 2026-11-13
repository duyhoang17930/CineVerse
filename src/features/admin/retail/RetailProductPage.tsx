import { useState } from 'react'
import {
  archiveAdminRetailVariant,
  deleteAdminRetailDraftProduct,
  listAdminRetailPriceVersions,
  listAdminRetailStockMovements,
  readAdminRetailCatalogProduct,
  transitionAdminRetailProduct,
  type AdminRetailCatalogProductDetail,
  type AdminRetailCatalogVariant,
} from '../../../api/admin-retail'
import {
  ConfirmDialog,
  DataTable,
  DetailList,
  EmptyState,
  ErrorNotice,
  LoadingRows,
  Mono,
  Notice,
  PageHeader,
  Panel,
  StatCard,
  StatusBadge,
  formatDateTime,
  formatMoney,
  formatNumber,
  useAdminMutation,
  useAdminResource,
} from '../ui'
import { RetailImageManager } from './RetailImageManager'
import { PriceDrawer, ProductDrawer, StockDrawer, VariantDrawer } from './RetailForms'
import {
  PriceStateBadge,
  StockBadge,
  canChangeProduct,
  productStatusLabels,
  reasonLabels,
  useCommandKey,
  variantStatusLabels,
  type RetailAbilities,
} from './shared'

type AdminRetailAuditEventView = AdminRetailCatalogProductDetail['audit'][number]

type Confirm = 'publish' | 'archive' | 'delete' | { archiveVariant: AdminRetailCatalogVariant }

const auditActionLabels: Record<AdminRetailAuditEventView['action'], string> = {
  created: 'Tạo mới',
  updated: 'Cập nhật',
  published: 'Xuất bản',
  archived: 'Lưu trữ',
  removed: 'Gỡ bỏ',
  deleted: 'Xóa',
}
const auditEntityLabels: Record<AdminRetailAuditEventView['entityType'], string> = {
  product: 'Sản phẩm',
  variant: 'Biến thể',
  price: 'Giá',
  image: 'Hình ảnh',
}

export function RetailProductPage({
  slug,
  abilities,
}: {
  slug: string
  abilities: RetailAbilities
}) {
  const resource = useAdminResource(
    () => readAdminRetailCatalogProduct(slug).then((result) => result.data),
    [slug],
    'Không tải được thông tin sản phẩm.',
  )
  const [override, setOverride] = useState<AdminRetailCatalogProductDetail | null>(null)
  const product = override && override.id === resource.data?.id ? override : resource.data
  const [editing, setEditing] = useState(false)
  const [variantForm, setVariantForm] = useState<{ variant?: AdminRetailCatalogVariant } | null>(
    null,
  )
  const [priceFor, setPriceFor] = useState<AdminRetailCatalogVariant | null>(null)
  const [stockFor, setStockFor] = useState<AdminRetailCatalogVariant | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [historyKey, setHistoryKey] = useState(0)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const mutation = useAdminMutation()
  const command = useCommandKey()

  const reload = () => {
    setOverride(null)
    resource.reload()
    setHistoryKey((value) => value + 1)
  }

  if (resource.loading && !product) {
    return (
      <section>
        <PageHeader
          title="Đang tải sản phẩm…"
          backHref="/admin/retail/products"
          backLabel="Danh sách sản phẩm"
        />
        <LoadingRows rows={6} />
      </section>
    )
  }
  if (!product) {
    return (
      <section>
        <PageHeader
          title="Không tìm thấy sản phẩm"
          backHref="/admin/retail/products"
          backLabel="Danh sách sản phẩm"
        />
        <ErrorNotice error={resource.error || 'Sản phẩm không tồn tại hoặc đã bị xóa.'} />
      </section>
    )
  }

  const current = product
  const canChange = canChangeProduct(abilities, current.status)
  const activeVariants = current.variants.filter((variant) => variant.status === 'active')
  const selected =
    current.variants.find((variant) => variant.id === selectedId) ?? current.variants[0] ?? null
  const totals = activeVariants.reduce(
    (sum, variant) => ({
      available: sum.available + (variant.inventory?.availableQuantity ?? 0),
      reserved: sum.reserved + (variant.inventory?.reservedQuantity ?? 0),
      sold: sum.sold + (variant.inventory?.soldQuantity ?? 0),
    }),
    { available: 0, reserved: 0, sold: 0 },
  )
  const hasReservations = current.reservedQuantity > 0 || current.awaitingPaymentOrders > 0
  const readyToPublish = activeVariants.some((variant) => variant.pendingPrice?.status === 'draft')

  async function runConfirm() {
    if (!confirm) return
    if (confirm === 'delete') {
      const result = await mutation.run(() =>
        deleteAdminRetailDraftProduct(
          current.id,
          { expectedUpdatedAt: current.updatedAt },
          command.key,
        ),
      )
      if (result) window.location.href = '/admin/retail/products'
      return
    }
    if (typeof confirm === 'object') {
      const result = await mutation.run(() =>
        archiveAdminRetailVariant(confirm.archiveVariant.id, command.key),
      )
      if (!result) return
      command.rotate()
      setConfirm(null)
      reload()
      return
    }
    const result = await mutation.run(() =>
      transitionAdminRetailProduct(
        current.id,
        { action: confirm, expectedUpdatedAt: current.updatedAt },
        command.key,
      ),
    )
    if (!result) return
    command.rotate()
    setConfirm(null)
    setOverride(result.data)
    setHistoryKey((value) => value + 1)
  }

  function openConfirm(next: Confirm) {
    mutation.setError(null)
    command.rotate()
    setConfirm(next)
  }

  const variantColumns = [
    {
      key: 'variant',
      header: 'Biến thể',
      render: (variant: AdminRetailCatalogVariant) => (
        <div>
          <p className="font-bold text-[#1f2433]">{variant.label}</p>
          <Mono>{variant.sku}</Mono>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (variant: AdminRetailCatalogVariant) => (
        <StatusBadge status={variant.status} label={variantStatusLabels[variant.status]} />
      ),
    },
    {
      key: 'price',
      header: 'Giá',
      align: 'right' as const,
      render: (variant: AdminRetailCatalogVariant) => (
        <div>
          <p className="font-bold">
            {variant.currentPrice
              ? formatMoney(variant.currentPrice.amount, variant.currentPrice.currency)
              : '—'}
          </p>
          {variant.pendingPrice && (
            <p className="text-[11px] text-[#6b7080]">
              {variant.pendingPrice.state === 'draft'
                ? 'Nháp'
                : 'Từ ' + formatDateTime(variant.pendingPrice.validFrom)}
              : {formatMoney(variant.pendingPrice.amount, variant.pendingPrice.currency)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'available',
      header: 'Khả dụng',
      align: 'right' as const,
      render: (variant: AdminRetailCatalogVariant) => (
        <strong>{formatNumber(variant.inventory?.availableQuantity ?? 0)}</strong>
      ),
    },
    {
      key: 'reserved',
      header: 'Giữ chỗ',
      align: 'right' as const,
      render: (variant: AdminRetailCatalogVariant) =>
        formatNumber(variant.inventory?.reservedQuantity ?? 0),
    },
    {
      key: 'sold',
      header: 'Đã bán',
      align: 'right' as const,
      render: (variant: AdminRetailCatalogVariant) =>
        formatNumber(variant.inventory?.soldQuantity ?? 0),
    },
    {
      key: 'level',
      header: 'Mức tồn',
      render: (variant: AdminRetailCatalogVariant) =>
        variant.status === 'active' ? <StockBadge level={variant.stockLevel} /> : '—',
    },
    {
      key: 'actions',
      header: '',
      align: 'right' as const,
      render: (variant: AdminRetailCatalogVariant) => {
        const live = variant.status === 'active' && current.status !== 'archived'
        return (
          <div
            className="flex flex-wrap justify-end gap-1.5"
            onClick={(event) => event.stopPropagation()}
          >
            {live && canChange && (
              <button
                type="button"
                className="admin-button admin-button-secondary admin-button-sm"
                onClick={() => setPriceFor(variant)}
              >
                Đặt giá
              </button>
            )}
            {abilities.adjustStock && variant.inventory && (
              <button
                type="button"
                className="admin-button admin-button-blue admin-button-sm"
                onClick={() => setStockFor(variant)}
              >
                Điều chỉnh tồn kho
              </button>
            )}
            {live && canChange && (
              <button
                type="button"
                className="admin-button admin-button-secondary admin-button-sm"
                onClick={() => setVariantForm({ variant })}
              >
                Sửa
              </button>
            )}
            {live && canChange && (
              <button
                type="button"
                className="admin-button admin-button-ghost-danger admin-button-sm"
                onClick={() => openConfirm({ archiveVariant: variant })}
              >
                Lưu trữ
              </button>
            )}
          </div>
        )
      },
    },
  ]

  const confirmCopy =
    confirm === 'publish'
      ? {
          title: 'Xuất bản sản phẩm?',
          body: 'Sản phẩm và các giá nháp của biến thể đang bán sẽ hiển thị với khách hàng ngay lập tức.',
          label: 'Xuất bản',
          tone: 'primary' as const,
        }
      : confirm === 'archive'
        ? {
            title: 'Lưu trữ sản phẩm?',
            body: 'Sản phẩm sẽ ngừng hiển thị với khách hàng. Lịch sử giá và tồn kho vẫn được giữ lại; thao tác này không thể hoàn tác.',
            label: 'Lưu trữ',
            tone: 'danger' as const,
          }
        : confirm === 'delete'
          ? {
              title: 'Xóa bản nháp?',
              body: 'Bản nháp chưa từng được bán hoặc nhập kho sẽ bị xóa vĩnh viễn. Nhật ký thao tác vẫn được giữ lại.',
              label: 'Xóa bản nháp',
              tone: 'danger' as const,
            }
          : confirm
            ? {
                title: `Lưu trữ biến thể ${confirm.archiveVariant.label}?`,
                body: 'Biến thể sẽ ngừng bán. Không thể lưu trữ khi còn hàng đang giữ chỗ hoặc đơn chờ thanh toán.',
                label: 'Lưu trữ biến thể',
                tone: 'danger' as const,
              }
            : null

  return (
    <section>
      <PageHeader
        backHref="/admin/retail/products"
        backLabel="Danh sách sản phẩm"
        eyebrow={`CineTag · ${current.category}`}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {current.title}
            <StatusBadge status={current.status} label={productStatusLabels[current.status]} />
          </span>
        }
        description={<Mono>{current.slug}</Mono>}
        actions={
          <>
            {canChange && (
              <button
                type="button"
                className="admin-button admin-button-secondary"
                onClick={() => setEditing(true)}
              >
                Chỉnh sửa
              </button>
            )}
            {current.status !== 'archived' && canChange && (
              <button
                type="button"
                className="admin-button admin-button-secondary"
                onClick={() => setVariantForm({})}
              >
                + Thêm biến thể
              </button>
            )}
            {current.status === 'draft' && abilities.publish && (
              <button
                type="button"
                className="admin-button admin-button-primary"
                disabled={!readyToPublish}
                title={readyToPublish ? undefined : 'Cần ít nhất một biến thể có giá nháp'}
                onClick={() => openConfirm('publish')}
              >
                Xuất bản
              </button>
            )}
            {current.status !== 'archived' && abilities.publish && (
              <button
                type="button"
                className="admin-button admin-button-ghost-danger"
                disabled={hasReservations}
                title={
                  hasReservations ? 'Còn hàng đang giữ chỗ hoặc đơn chờ thanh toán' : undefined
                }
                onClick={() => openConfirm('archive')}
              >
                Lưu trữ
              </button>
            )}
            {current.canDelete && abilities.edit && (
              <button
                type="button"
                className="admin-button admin-button-danger"
                onClick={() => openConfirm('delete')}
              >
                Xóa bản nháp
              </button>
            )}
          </>
        }
      />

      {current.status === 'draft' && !readyToPublish && (
        <div className="mb-4">
          <Notice tone="info">
            Để xuất bản, hãy thêm ít nhất một biến thể và đặt giá nháp cho biến thể đó.
          </Notice>
        </div>
      )}
      {hasReservations && current.status !== 'archived' && (
        <div className="mb-4">
          <Notice tone="warning">
            {formatNumber(current.reservedQuantity)} sản phẩm đang được giữ chỗ ·{' '}
            {formatNumber(current.awaitingPaymentOrders)} đơn chờ thanh toán. Chưa thể lưu trữ.
          </Notice>
        </div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Biến thể đang bán"
          value={formatNumber(activeVariants.length)}
          hint={`${formatNumber(current.variants.length)} biến thể tổng cộng`}
        />
        <StatCard label="Khả dụng" value={formatNumber(totals.available)} accent="#1baf7a" />
        <StatCard label="Đang giữ chỗ" value={formatNumber(totals.reserved)} accent="#f58020" />
        <StatCard label="Đã bán" value={formatNumber(totals.sold)} accent="#034ea2" />
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <Panel title="Mô tả sản phẩm">
          <p className="whitespace-pre-wrap text-sm leading-6 text-[#3b4152]">
            {current.description || 'Chưa có mô tả.'}
          </p>
        </Panel>
        <Panel title="Nguồn và xuất bản">
          <DetailList
            items={[
              ['Nguồn dữ liệu', current.sourceOwner],
              ['Tham chiếu', <span className="break-all text-xs">{current.sourceReference}</span>],
              ['Xuất bản lúc', formatDateTime(current.publishedAt)],
              ['Cập nhật', formatDateTime(current.updatedAt)],
              ['Hình ảnh', current.hasImage ? 'Có (riêng tư)' : 'Chưa có'],
              ['Tạo lúc', formatDateTime(current.createdAt)],
            ]}
          />
        </Panel>
      </div>

      <RetailImageManager product={current} canChange={canChange} onChanged={reload} />

      <Panel
        title="Biến thể, giá và tồn kho"
        description="Chọn một biến thể để xem lịch sử giá và sổ biến động kho."
        padded={false}
        className="mb-5"
      >
        <ErrorNotice error={resource.error} />
        <DataTable
          columns={variantColumns}
          rows={current.variants}
          rowKey={(variant) => variant.id}
          onRowClick={(variant) => setSelectedId(variant.id)}
          caption="Biến thể sản phẩm"
          empty={
            <div className="p-5">
              <EmptyState
                title="Chưa có biến thể"
                body="Thêm biến thể (SKU) để đặt giá và quản lý tồn kho."
                action={
                  current.status !== 'archived' && canChange ? (
                    <button
                      type="button"
                      className="admin-button admin-button-primary"
                      onClick={() => setVariantForm({})}
                    >
                      + Thêm biến thể
                    </button>
                  ) : undefined
                }
              />
            </div>
          }
        />
      </Panel>

      {selected && (
        <div className="mb-5 grid gap-4 xl:grid-cols-2">
          <PriceHistory variant={selected} reloadKey={historyKey} />
          <MovementHistory variant={selected} reloadKey={historyKey} />
        </div>
      )}

      <Panel
        title="Nhật ký thay đổi"
        description="50 thay đổi gần nhất của sản phẩm, biến thể và giá."
      >
        {current.audit.length ? (
          <ol className="space-y-3">
            {current.audit.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1f6] pb-3 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1f2433]">
                    {auditEntityLabels[event.entityType]} · {auditActionLabels[event.action]}
                    {event.fromStatus && event.toStatus && event.fromStatus !== event.toStatus && (
                      <span className="ml-2 text-xs font-normal text-[#6b7080]">
                        {event.fromStatus} → {event.toStatus}
                      </span>
                    )}
                  </p>
                  {event.changedFields.length > 0 && event.action === 'updated' && (
                    <p className="mt-0.5 text-xs text-[#6b7080]">
                      Trường thay đổi: {event.changedFields.join(', ')}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-[#8a90a0]">
                    {event.actorId ? `Nhân viên ${event.actorId.slice(0, 8)}` : 'Hệ thống'}
                    {event.permission ? ` · ${event.permission}` : ''}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-[#6b7080]">
                  {formatDateTime(event.occurredAt)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-[#6b7080]">Chưa có thay đổi nào được ghi nhận.</p>
        )}
      </Panel>

      <ProductDrawer
        open={editing}
        product={current}
        onClose={() => setEditing(false)}
        onSaved={(next) => {
          setOverride(next)
          setHistoryKey((value) => value + 1)
        }}
      />
      <VariantDrawer
        open={Boolean(variantForm)}
        productId={current.id}
        productStatus={current.status}
        variant={variantForm?.variant}
        onClose={() => setVariantForm(null)}
        onSaved={reload}
      />
      <PriceDrawer
        open={Boolean(priceFor)}
        variant={priceFor}
        productStatus={current.status}
        onClose={() => setPriceFor(null)}
        onSaved={reload}
      />
      <StockDrawer
        open={Boolean(stockFor)}
        variant={stockFor}
        onClose={() => setStockFor(null)}
        onSaved={() => {
          if (stockFor) setSelectedId(stockFor.id)
          reload()
        }}
      />
      {confirmCopy && (
        <ConfirmDialog
          open
          title={confirmCopy.title}
          body={confirmCopy.body}
          confirmLabel={confirmCopy.label}
          tone={confirmCopy.tone}
          pending={mutation.pending}
          error={mutation.error}
          onConfirm={() => void runConfirm()}
          onCancel={() => setConfirm(null)}
        />
      )}
    </section>
  )
}

function PriceHistory({
  variant,
  reloadKey,
}: {
  variant: AdminRetailCatalogVariant
  reloadKey: number
}) {
  const prices = useAdminResource(
    () => listAdminRetailPriceVersions(variant.id, { limit: 50 }),
    [variant.id, reloadKey],
    'Không tải được lịch sử giá.',
  )
  return (
    <Panel
      title={`Lịch sử giá · ${variant.label}`}
      description="Các phiên bản giá không thể sửa; giá mới thay thế giá cũ."
      padded={false}
    >
      <ErrorNotice error={prices.error} />
      <DataTable
        columns={[
          {
            key: 'version',
            header: 'Phiên bản',
            render: (price) => <strong>v{price.version}</strong>,
          },
          {
            key: 'amount',
            header: 'Giá',
            align: 'right',
            render: (price) => formatMoney(price.amount, price.currency),
          },
          {
            key: 'state',
            header: 'Trạng thái',
            render: (price) => <PriceStateBadge state={price.state} />,
          },
          {
            key: 'window',
            header: 'Hiệu lực',
            render: (price) => (
              <span className="text-xs">
                {formatDateTime(price.validFrom)} →{' '}
                {price.validUntil ? formatDateTime(price.validUntil) : 'không thời hạn'}
              </span>
            ),
          },
        ]}
        rows={prices.data?.data ?? []}
        rowKey={(price) => price.id}
        loading={prices.loading}
        empty={<p className="p-5 text-sm text-[#6b7080]">Chưa có phiên bản giá.</p>}
      />
    </Panel>
  )
}

function MovementHistory({
  variant,
  reloadKey,
}: {
  variant: AdminRetailCatalogVariant
  reloadKey: number
}) {
  const movements = useAdminResource(
    () => listAdminRetailStockMovements(variant.id, { limit: 50 }),
    [variant.id, reloadKey],
    'Không tải được sổ biến động kho.',
  )
  return (
    <Panel
      title={`Biến động kho · ${variant.label}`}
      description="Sổ ghi chỉ thêm; mọi sửa sai được ghi bằng một điều chỉnh bù trừ."
      padded={false}
    >
      <ErrorNotice error={movements.error} />
      <DataTable
        columns={[
          {
            key: 'time',
            header: 'Thời điểm',
            render: (row) => <span className="text-xs">{formatDateTime(row.createdAt)}</span>,
          },
          {
            key: 'reason',
            header: 'Lý do',
            render: (row) => (
              <div>
                <p className="text-sm font-bold">{reasonLabels[row.reasonCode]}</p>
                {row.note && (
                  <p className="max-w-56 truncate text-xs text-[#6b7080]" title={row.note}>
                    {row.note}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'delta',
            header: 'Thay đổi',
            align: 'right',
            render: (row) => (
              <strong className={row.delta > 0 ? 'text-[#0ca30c]' : 'text-[#d03b3b]'}>
                {row.delta > 0 ? '+' : ''}
                {formatNumber(row.delta)}
              </strong>
            ),
          },
          {
            key: 'balance',
            header: 'Khả dụng',
            align: 'right',
            render: (row) => (
              <span className="text-xs">
                {formatNumber(row.availableBefore)} →{' '}
                <strong>{formatNumber(row.availableAfter)}</strong>
              </span>
            ),
          },
          {
            key: 'actor',
            header: 'Người thực hiện',
            render: (row) => <Mono>{row.actorId.slice(0, 8)}</Mono>,
          },
        ]}
        rows={movements.data?.data ?? []}
        rowKey={(row) => row.id}
        loading={movements.loading}
        empty={
          <p className="p-5 text-sm text-[#6b7080]">Chưa có biến động kho nào được ghi nhận.</p>
        }
      />
    </Panel>
  )
}
