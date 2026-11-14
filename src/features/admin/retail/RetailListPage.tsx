import { useState, type FormEvent } from 'react'
import {
  listAdminRetailCatalogProducts,
  listAdminRetailInventory,
  listAdminRetailOrders,
  readAdminRetailOverview,
  type AdminRetailCatalogProductSummary,
  type AdminRetailCatalogStatus,
  type AdminRetailInventoryRow,
  type AdminRetailOrder,
  type AdminRetailOrderStatus,
} from '../../../api/admin-retail'
import {
  BarList,
  ColumnChart,
  DataTable,
  Drawer,
  DetailList,
  EmptyState,
  ErrorNotice,
  Mono,
  PageHeader,
  Pager,
  Panel,
  StackedBar,
  StatCard,
  StatusBadge,
  Tabs,
  Toolbar,
  formatDateTime,
  formatMoney,
  formatNumber,
  inputClass,
  useAdminResource,
  useCursorPager,
  type Column,
} from '../ui'
import { ProductDrawer, StockDrawer } from './RetailForms'
import {
  StockBadge,
  labelledDatums,
  orderStatusLabels,
  orderStatusOrder,
  priceText,
  productStatusLabels,
  type RetailAbilities,
} from './shared'

type TabValue = 'products' | 'low-stock' | 'orders'

const productHref = (slug: string) => `/admin/retail/products/${encodeURIComponent(slug)}`

export function RetailListPage({ abilities }: { abilities: RetailAbilities }) {
  const [tab, setTab] = useState<TabValue>('products')
  const [creating, setCreating] = useState(false)
  const overview = useAdminResource(
    () => readAdminRetailOverview().then((result) => result.data),
    [],
    'Không tải được số liệu tổng quan CineTag.',
  )
  const data = overview.data
  const revenueDays =
    data?.revenue.days.map((day) => ({
      label: day.date.slice(8, 10) + '/' + day.date.slice(5, 7),
      value: Number(day.amount),
    })) ?? []

  return (
    <section>
      <PageHeader
        eyebrow="CineTag"
        title="Sản phẩm và tồn kho"
        description="Quản lý sản phẩm, biến thể, phiên bản giá và sổ biến động kho. Mọi thay đổi đều được ghi nhật ký; tồn kho chỉ thay đổi qua phiếu điều chỉnh."
        actions={
          abilities.edit ? (
            <button
              type="button"
              className="admin-button admin-button-primary"
              onClick={() => setCreating(true)}
            >
              + Tạo bản nháp
            </button>
          ) : undefined
        }
      />

      <ErrorNotice error={overview.error} />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sản phẩm đang bán"
          value={data ? formatNumber(data.products.published) : '—'}
          hint={
            data
              ? `${formatNumber(data.products.draft)} bản nháp · ${formatNumber(data.products.archived)} đã lưu trữ`
              : undefined
          }
          icon="▣"
        />
        <StatCard
          label="Số lượng khả dụng"
          value={data ? formatNumber(data.units.available) : '—'}
          hint={
            data
              ? `${formatNumber(data.units.reserved)} đang giữ chỗ · ${formatNumber(data.units.sold)} đã bán`
              : undefined
          }
          accent="#1baf7a"
          icon="▤"
        />
        <StatCard
          label="Biến thể sắp hết hàng"
          value={data ? formatNumber(data.stock.lowStockVariants) : '—'}
          hint={
            data
              ? `≤ ${data.lowStockThreshold} sản phẩm · ${formatNumber(data.stock.outOfStockVariants)} biến thể hết hàng`
              : undefined
          }
          accent="#f58020"
          icon="!"
        />
        <StatCard
          label="Doanh thu 14 ngày"
          value={data ? formatMoney(data.revenue.total, data.revenue.currency) : '—'}
          hint="Đơn đã thanh toán hoặc đã giao"
          accent="#034ea2"
          icon="₫"
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Doanh thu theo ngày" description="14 ngày gần nhất, giờ Việt Nam (VND).">
          <ColumnChart
            items={revenueDays}
            format={(value) => formatMoney(value, 'VND')}
            emptyLabel="Chưa có doanh thu trong 14 ngày qua"
          />
        </Panel>
        <Panel
          title="Tồn kho thấp nhất"
          description="Biến thể đang bán có số lượng khả dụng thấp nhất."
        >
          <BarList
            items={
              data?.stock.lowStock.map((row) => ({
                label: `${row.productTitle} · ${row.label}`,
                value: row.availableQuantity,
                color: row.availableQuantity === 0 ? '#d03b3b' : '#f58020',
              })) ?? []
            }
            emptyLabel={
              data?.stock.lowStock.length
                ? 'Tất cả biến thể trong danh sách đều đã hết hàng'
                : 'Không có biến thể nào sắp hết hàng'
            }
          />
          {data &&
            data.stock.lowStock.length > 0 &&
            data.stock.lowStock.every((row) => row.availableQuantity === 0) && (
              <ul className="mt-2 space-y-1 text-xs text-[#6b7080]">
                {data.stock.lowStock.slice(0, 5).map((row) => (
                  <li key={row.variantId} className="flex justify-between gap-3">
                    <a
                      className="truncate font-bold text-[#034ea2] hover:underline"
                      href={productHref(row.productSlug)}
                    >
                      {row.productTitle}
                    </a>
                    <span className="shrink-0 font-mono">{row.sku}</span>
                  </li>
                ))}
              </ul>
            )}
          {data && (
            <div className="mt-4 border-t border-[#eef1f6] pt-4">
              <p className="mb-2 text-xs font-bold text-[#6b7080]">Đơn hàng theo trạng thái</p>
              <StackedBar
                items={labelledDatums(
                  data.orders.byStatus,
                  orderStatusLabels,
                  orderStatusOrder,
                ).filter((item) => item.value > 0)}
              />
              {data.orders.total === 0 && (
                <p className="text-xs text-[#8a90a0]">Chưa có đơn hàng CineTag.</p>
              )}
            </div>
          )}
        </Panel>
      </div>

      <Tabs<TabValue>
        label="Khu vực CineTag"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'products', label: 'Sản phẩm', count: data?.products.total },
          {
            value: 'low-stock',
            label: 'Sắp hết hàng',
            count: data ? data.stock.lowStockVariants + data.stock.outOfStockVariants : undefined,
          },
          { value: 'orders', label: 'Đơn hàng', count: data?.orders.total },
        ]}
      />
      {tab === 'products' && <ProductsTab />}
      {tab === 'low-stock' && <LowStockTab abilities={abilities} onChanged={overview.reload} />}
      {tab === 'orders' && <OrdersTab />}

      <ProductDrawer open={creating} onClose={() => setCreating(false)} />
    </section>
  )
}

/* ----------------------------------------------------------------- products */

function ProductsTab() {
  const [status, setStatus] = useState<AdminRetailCatalogStatus | ''>('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const pager = useCursorPager()
  const products = useAdminResource(
    () =>
      listAdminRetailCatalogProducts({
        limit: 20,
        ...(status ? { status } : {}),
        ...(search ? { q: search } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [status, search, pager.cursor],
    'Không tải được danh sách sản phẩm.',
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    setSearch(searchInput.trim())
    pager.reset()
  }

  const columns: Array<Column<AdminRetailCatalogProductSummary>> = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (row) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#e3e7ef] bg-[#f4f6fa]">
            {row.thumbnailUrl ? (
              <img
                src={row.thumbnailUrl}
                alt=""
                className="size-full object-cover"
                loading="lazy"
              />
            ) : (
              <span aria-hidden="true" className="text-xs text-[#9aa1b1]">
                ▣
              </span>
            )}
          </span>
          <div className="min-w-0">
            <a className="font-bold text-[#034ea2] hover:underline" href={productHref(row.slug)}>
              {row.title}
            </a>
            <div className="mt-0.5">
              <Mono>{row.slug}</Mono>
            </div>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Danh mục', render: (row) => <Mono>{row.category}</Mono> },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} label={productStatusLabels[row.status]} />,
    },
    { key: 'price', header: 'Giá từ', align: 'right', render: (row) => priceText(row.minPrice) },
    {
      key: 'variants',
      header: 'Biến thể',
      align: 'right',
      render: (row) => formatNumber(row.activeVariantCount),
    },
    {
      key: 'stock',
      header: 'Khả dụng / Giữ chỗ',
      align: 'right',
      render: (row) => (
        <span>
          <strong>{formatNumber(row.availableQuantity)}</strong>
          <span className="text-[#8a90a0]"> / {formatNumber(row.reservedQuantity)}</span>
        </span>
      ),
    },
    {
      key: 'alerts',
      header: 'Cảnh báo kho',
      render: (row) =>
        row.outOfStockVariants > 0 ? (
          <StockBadge level="out_of_stock" />
        ) : row.lowStockVariants > 0 ? (
          <StockBadge level="low_stock" />
        ) : row.activeVariantCount ? (
          <StockBadge level="in_stock" />
        ) : (
          <span className="text-xs text-[#8a90a0]">Chưa có biến thể</span>
        ),
    },
    { key: 'updated', header: 'Cập nhật', render: (row) => formatDateTime(row.updatedAt) },
  ]

  return (
    <>
      <Toolbar>
        <form className="flex flex-1 flex-wrap items-end gap-3" onSubmit={submit}>
          <label className="min-w-56 flex-1 text-xs font-bold text-[#3b4152]">
            Tìm sản phẩm
            <input
              className={`${inputClass} mt-1.5`}
              value={searchInput}
              maxLength={120}
              placeholder="Tên hoặc slug sản phẩm"
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
          <label className="w-48 text-xs font-bold text-[#3b4152]">
            Trạng thái
            <select
              className={`${inputClass} mt-1.5`}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as AdminRetailCatalogStatus | '')
                pager.reset()
              }}
            >
              <option value="">Tất cả</option>
              <option value="draft">Bản nháp</option>
              <option value="published">Đã xuất bản</option>
              <option value="archived">Đã lưu trữ</option>
            </select>
          </label>
          <button type="submit" className="admin-button admin-button-blue">
            Tìm kiếm
          </button>
        </form>
      </Toolbar>
      <Panel padded={false}>
        <ErrorNotice error={products.error} />
        <DataTable
          columns={columns}
          rows={products.data?.data ?? []}
          rowKey={(row) => row.id}
          loading={products.loading}
          onRowClick={(row) => {
            window.location.href = productHref(row.slug)
          }}
          caption="Danh sách sản phẩm CineTag"
          empty={
            <div className="p-5">
              <EmptyState
                title="Không có sản phẩm phù hợp"
                body="Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm."
              />
            </div>
          }
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(products.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(products.data?.page.nextCursor)}
          summary={
            products.loading
              ? 'Đang tải…'
              : `${products.data?.data.length ?? 0} sản phẩm trên trang này`
          }
        />
      </Panel>
    </>
  )
}

/* ---------------------------------------------------------------- low stock */

function LowStockTab({
  abilities,
  onChanged,
}: {
  abilities: RetailAbilities
  onChanged: () => void
}) {
  const [stock, setStock] = useState<'low' | 'out' | 'all'>('low')
  const [adjusting, setAdjusting] = useState<AdminRetailInventoryRow | null>(null)
  const pager = useCursorPager()
  const rows = useAdminResource(
    () =>
      listAdminRetailInventory({
        limit: 20,
        stock,
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [stock, pager.cursor],
    'Không tải được danh sách tồn kho.',
  )

  const columns: Array<Column<AdminRetailInventoryRow>> = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (row) => (
        <div>
          <a
            className="font-bold text-[#034ea2] hover:underline"
            href={productHref(row.productSlug)}
          >
            {row.productTitle}
          </a>
          <p className="mt-0.5 text-xs text-[#6b7080]">{row.label}</p>
        </div>
      ),
    },
    { key: 'sku', header: 'SKU', render: (row) => <Mono>{row.sku}</Mono> },
    {
      key: 'level',
      header: 'Mức tồn',
      render: (row) => <StockBadge level={row.stockLevel} />,
    },
    {
      key: 'available',
      header: 'Khả dụng',
      align: 'right',
      render: (row) => <strong>{formatNumber(row.availableQuantity)}</strong>,
    },
    {
      key: 'reserved',
      header: 'Giữ chỗ',
      align: 'right',
      render: (row) => formatNumber(row.reservedQuantity),
    },
    {
      key: 'sold',
      header: 'Đã bán',
      align: 'right',
      render: (row) => formatNumber(row.soldQuantity),
    },
    { key: 'updated', header: 'Cập nhật', render: (row) => formatDateTime(row.updatedAt) },
    ...(abilities.adjustStock
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            render: (row: AdminRetailInventoryRow) => (
              <button
                type="button"
                className="admin-button admin-button-secondary admin-button-sm"
                onClick={(event) => {
                  event.stopPropagation()
                  setAdjusting(row)
                }}
              >
                Điều chỉnh
              </button>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      <Toolbar>
        <label className="w-64 text-xs font-bold text-[#3b4152]">
          Hiển thị
          <select
            className={`${inputClass} mt-1.5`}
            value={stock}
            onChange={(event) => {
              setStock(event.target.value as 'low' | 'out' | 'all')
              pager.reset()
            }}
          >
            <option value="low">Sắp hết và đã hết hàng (≤ 5)</option>
            <option value="out">Chỉ hết hàng</option>
            <option value="all">Tất cả biến thể</option>
          </select>
        </label>
      </Toolbar>
      <Panel padded={false}>
        <ErrorNotice error={rows.error} />
        <DataTable
          columns={columns}
          rows={rows.data?.data ?? []}
          rowKey={(row) => row.variantId}
          loading={rows.loading}
          caption="Biến thể sắp hết hàng"
          empty={
            <div className="p-5">
              <EmptyState
                title="Không có biến thể nào cần chú ý"
                body="Tồn kho các biến thể đang ổn định."
              />
            </div>
          }
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(rows.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(rows.data?.page.nextCursor)}
        />
      </Panel>
      <StockDrawer
        open={Boolean(adjusting)}
        variant={
          adjusting
            ? {
                id: adjusting.variantId,
                sku: adjusting.sku,
                label: `${adjusting.productTitle} · ${adjusting.label}`,
                inventory: {
                  availableQuantity: adjusting.availableQuantity,
                  reservedQuantity: adjusting.reservedQuantity,
                  soldQuantity: adjusting.soldQuantity,
                  updatedAt: adjusting.updatedAt,
                },
              }
            : null
        }
        onClose={() => setAdjusting(null)}
        onSaved={() => {
          rows.reload()
          onChanged()
        }}
      />
    </>
  )
}

/* ------------------------------------------------------------------- orders */

function OrdersTab() {
  const [status, setStatus] = useState<AdminRetailOrderStatus | ''>('')
  const [selected, setSelected] = useState<AdminRetailOrder | null>(null)
  const pager = useCursorPager()
  const orders = useAdminResource(
    () =>
      listAdminRetailOrders({
        limit: 20,
        ...(status ? { status } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [status, pager.cursor],
    'Không tải được danh sách đơn hàng.',
  )

  const columns: Array<Column<AdminRetailOrder>> = [
    {
      key: 'id',
      header: 'Mã đơn',
      render: (row) => <Mono>{row.id.slice(0, 8).toUpperCase()}</Mono>,
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <StatusBadge status={row.status} label={orderStatusLabels[row.status]} />,
    },
    {
      key: 'items',
      header: 'Sản phẩm',
      render: (row) => (
        <span className="text-xs">
          {row.lines[0]?.productTitle ?? '—'}
          {row.lineCount > 1 ? ` và ${row.lineCount - 1} dòng khác` : ''}
        </span>
      ),
    },
    {
      key: 'qty',
      header: 'Số lượng',
      align: 'right',
      render: (row) => formatNumber(row.itemCount),
    },
    {
      key: 'total',
      header: 'Tổng tiền',
      align: 'right',
      render: (row) => <strong>{formatMoney(row.totalAmount, row.currency)}</strong>,
    },
    { key: 'created', header: 'Tạo lúc', render: (row) => formatDateTime(row.createdAt) },
  ]

  return (
    <>
      <Toolbar>
        <label className="w-56 text-xs font-bold text-[#3b4152]">
          Trạng thái đơn
          <select
            className={`${inputClass} mt-1.5`}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminRetailOrderStatus | '')
              pager.reset()
            }}
          >
            <option value="">Tất cả</option>
            {orderStatusOrder.map((value) => (
              <option key={value} value={value}>
                {orderStatusLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <p className="pb-2 text-xs text-[#6b7080]">
          Chế độ chỉ xem: không hiển thị thông tin khách hàng và không có thao tác xử lý đơn.
        </p>
      </Toolbar>
      <Panel padded={false}>
        <ErrorNotice error={orders.error} />
        <DataTable
          columns={columns}
          rows={orders.data?.data ?? []}
          rowKey={(row) => row.id}
          loading={orders.loading}
          onRowClick={setSelected}
          caption="Đơn hàng CineTag gần đây"
          empty={
            <div className="p-5">
              <EmptyState
                title="Chưa có đơn hàng"
                body="Đơn hàng CineTag sẽ xuất hiện tại đây khi khách đặt mua."
              />
            </div>
          }
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(orders.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(orders.data?.page.nextCursor)}
        />
      </Panel>
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Đơn hàng ${selected.id.slice(0, 8).toUpperCase()}` : ''}
        description="Thông tin đơn hàng (chỉ xem)."
      >
        {selected && (
          <div className="space-y-5">
            <DetailList
              items={[
                [
                  'Trạng thái',
                  <StatusBadge
                    status={selected.status}
                    label={orderStatusLabels[selected.status]}
                  />,
                ],
                ['Tổng tiền', formatMoney(selected.totalAmount, selected.currency)],
                ['Tạo lúc', formatDateTime(selected.createdAt)],
                ['Cập nhật', formatDateTime(selected.updatedAt)],
                ['Hạn thanh toán', formatDateTime(selected.expiresAt)],
                ['Mã đơn đầy đủ', <Mono>{selected.id}</Mono>],
              ]}
            />
            <DataTable
              columns={[
                {
                  key: 'product',
                  header: 'Sản phẩm',
                  render: (line) => (
                    <div>
                      <p className="font-bold">{line.productTitle}</p>
                      <p className="text-xs text-[#6b7080]">
                        {line.variantLabel} · <Mono>{line.sku}</Mono> · giá v{line.priceVersion}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'qty',
                  header: 'SL',
                  align: 'right',
                  render: (line) => formatNumber(line.quantity),
                },
                {
                  key: 'unit',
                  header: 'Đơn giá',
                  align: 'right',
                  render: (line) => formatMoney(line.unitAmount, line.currency),
                },
                {
                  key: 'total',
                  header: 'Thành tiền',
                  align: 'right',
                  render: (line) => formatMoney(line.totalAmount, line.currency),
                },
              ]}
              rows={selected.lines}
              rowKey={(line) => line.id}
            />
          </div>
        )}
      </Drawer>
    </>
  )
}
