import { useState } from 'react'
import {
  listAdminBookingOrders,
  type AdminBookingOrderStatus,
  type AdminBookingOrderSummary,
} from '../../../api/admin-booking'
import {
  DataTable,
  EmptyState,
  ErrorNotice,
  Field,
  Mono,
  Pager,
  Panel,
  StatusBadge,
  Toolbar,
  formatMoney,
  inputClass,
  useAdminResource,
  useCursorPager,
  type Column,
} from '../ui'
import { orderStatusLabels, shortId, viDateTime, viNumber } from './shared'

const columns: Array<Column<AdminBookingOrderSummary>> = [
  {
    key: 'order',
    header: 'Mã đơn',
    render: (row) => (
      <span title={row.id}>
        <Mono>{shortId(row.id)}</Mono>
      </span>
    ),
  },
  {
    key: 'session',
    header: 'Suất chiếu',
    render: (row) => (
      <span title={row.sessionId}>
        <Mono>{shortId(row.sessionId)}</Mono>
      </span>
    ),
  },
  {
    key: 'status',
    header: 'Trạng thái',
    render: (row) => (
      <StatusBadge status={row.status} label={orderStatusLabels[row.status] ?? row.status} />
    ),
  },
  { key: 'tickets', header: 'Vé', align: 'right', render: (row) => viNumber(row.ticketCount) },
  {
    key: 'concessions',
    header: 'Bắp nước',
    align: 'right',
    render: (row) => viNumber(row.concessionCount),
  },
  {
    key: 'discount',
    header: 'Giảm giá',
    align: 'right',
    render: (row) =>
      row.discountAmount === '0' ? '—' : `−${formatMoney(row.discountAmount, row.currency)}`,
  },
  {
    key: 'total',
    header: 'Tổng tiền',
    align: 'right',
    render: (row) => (
      <span className="font-extrabold">{formatMoney(row.totalAmount, row.currency)}</span>
    ),
  },
  { key: 'created', header: 'Tạo lúc', render: (row) => viDateTime(row.createdAt) },
]

/** Read-only order monitor. Member identity is never returned by the owner service. */
export function OrdersPanel() {
  const [status, setStatus] = useState<AdminBookingOrderStatus | ''>('')
  const pager = useCursorPager()
  const list = useAdminResource(
    () =>
      listAdminBookingOrders({
        ...(status ? { status } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
        limit: 25,
      }),
    [status, pager.cursor],
    'Không tải được danh sách đơn hàng.',
  )
  const rows = list.data?.data ?? []
  return (
    <>
      <Toolbar>
        <Field label="Trạng thái đơn">
          <select
            className={inputClass}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminBookingOrderStatus | '')
              pager.reset()
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(orderStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <button
          type="button"
          className="admin-button admin-button-secondary"
          onClick={list.reload}
          disabled={list.loading}
        >
          Làm mới
        </button>
      </Toolbar>
      <Panel
        title="Đơn đặt vé gần đây"
        description="Chỉ xem để theo dõi vận hành. Thông tin cá nhân của thành viên không được hiển thị."
        padded={false}
      >
        {list.error && (
          <div className="p-4">
            <ErrorNotice error={list.error} />
          </div>
        )}
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={list.loading}
          caption="Đơn đặt vé gần đây"
          empty={
            <div className="p-5">
              <EmptyState
                title="Chưa có đơn hàng"
                body="Đơn hàng sẽ xuất hiện tại đây khi khách hoàn tất bước đặt vé."
              />
            </div>
          }
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(list.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(list.data?.page.nextCursor)}
          summary={list.loading ? 'Đang tải…' : `${rows.length} đơn trên trang này`}
        />
      </Panel>
    </>
  )
}
