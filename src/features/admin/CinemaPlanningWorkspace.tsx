import { useMemo, useState } from 'react'
import { listAdminCinemaVenues, type AdminPermission } from '../../api/admin'
import {
  commandAdminCinemaPriceRule,
  commandAdminCinemaSession,
  deleteAdminCinemaPriceRule,
  deleteAdminCinemaSession,
  listAdminCinemaPriceRules,
  listAdminCinemaSessions,
  listAdminCinemaTicketClasses,
  readAdminCinemaOverview,
  readAdminCinemaSession,
  reviseAdminCinemaPriceRule,
  type AdminCinemaPriceRule,
  type AdminCinemaSalesState,
  type AdminCinemaSession,
  type AdminCinemaSessionAction,
  type AdminCinemaStatus,
} from '../../api/admin-cinema'
import {
  ColumnChart,
  ConfirmDialog,
  DataTable,
  DetailList,
  EmptyState,
  ErrorNotice,
  Field,
  LoadingRows,
  Mono,
  Notice,
  PageHeader,
  Pager,
  Panel,
  StackedBar,
  StatCard,
  Tabs,
  Toolbar,
  formatMoney,
  formatNumber,
  inputClass,
  statusColors,
  statusTone,
  useAdminMutation,
  useAdminResource,
  useCursorPager,
} from './ui'
import { PriceRuleDrawer, TicketClassManager } from './cinema/PricingForms'
import { SessionFormDrawer } from './cinema/SessionForm'
import {
  CinemaAuditList,
  CinemaStatusBadge,
  StatusSelect,
  WorkflowActions,
  countStatuses,
  formatDateTimeVi,
  formatTimeVi,
  hasPermission,
  statusCountDatums,
  statusLabel,
  weekdayLabels,
} from './cinema/shared'

export function CinemaPlanningWorkspace({
  area,
  scheduleId,
  permissions = [],
}: {
  area: 'schedules' | 'pricing'
  scheduleId?: string
  permissions?: AdminPermission[]
}) {
  if (scheduleId) return <SessionDetail sessionId={scheduleId} permissions={permissions} />
  return area === 'schedules' ? (
    <SchedulePlanner permissions={permissions} />
  ) : (
    <PricingWorkspace permissions={permissions} />
  )
}

/* -------------------------------------------------------------- schedules */

function localDateValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

function dayRange(date: string) {
  const start = new Date(`${date}T00:00:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { from: start.toISOString(), to: end.toISOString() }
}

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`)
  value.setDate(value.getDate() + days)
  return localDateValue(value)
}

const salesStates: AdminCinemaSalesState[] = ['open', 'closed', 'cancelled']

function SchedulePlanner({ permissions }: { permissions: AdminPermission[] }) {
  const canManage = hasPermission(permissions, 'cinema.sessions.manage')
  const [date, setDate] = useState(localDateValue())
  const [jumpNotice, setJumpNotice] = useState('')
  const [venueId, setVenueId] = useState('')
  const [status, setStatus] = useState<AdminCinemaStatus | ''>('')
  const [salesState, setSalesState] = useState<AdminCinemaSalesState | ''>('')
  const [view, setView] = useState<'timeline' | 'table'>('timeline')
  const [editing, setEditing] = useState<AdminCinemaSession | 'new' | null>(null)
  const overview = useAdminResource(() => readAdminCinemaOverview(), [], 'Không tải được số liệu tổng quan.')
  const venues = useAdminResource(() => listAdminCinemaVenues({ limit: 50 }), [], 'Không tải được danh sách rạp.')
  const range = dayRange(date)
  const sessions = useAdminResource(
    () =>
      listAdminCinemaSessions({
        ...range,
        limit: 200,
        ...(venueId ? { venueId } : {}),
        ...(status ? { status } : {}),
        ...(salesState ? { salesState } : {}),
      }),
    [date, venueId, status, salesState],
    'Không tải được suất chiếu.',
  )
  const rows = sessions.data?.data ?? []
  const stats = overview.data?.data
  const refresh = () => {
    sessions.reload()
    overview.reload()
  }

  return (
    <section>
      <PageHeader
        eyebrow="Vận hành rạp"
        title="Lịch chiếu"
        description="Lên lịch suất chiếu theo phòng, kiểm tra trùng lịch, xuất bản và điều khiển trạng thái bán vé."
        actions={
          canManage ? (
            <button type="button" className="admin-button admin-button-primary" onClick={() => setEditing('new')}>
              + Tạo suất chiếu
            </button>
          ) : null
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Suất sắp chiếu (đã xuất bản)" value={formatNumber(stats?.upcomingSessions ?? null)} />
        <StatCard label="Đang mở bán" value={formatNumber(stats?.upcomingOpenSessions ?? null)} accent="#1baf7a" />
        <StatCard label="Suất nháp / chờ duyệt" value={stats ? formatNumber(stats.counts.sessions.draft + stats.counts.sessions.in_review + stats.counts.sessions.changes_requested) : '—'} accent="#f58020" />
        <StatCard label="Suất trong ngày đã chọn" value={sessions.loading ? '…' : rows.length} accent="#eda100" />
      </div>
      <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Số suất chiếu 14 ngày tới" description="Tính theo giờ Việt Nam, không gồm suất đã lưu trữ.">
          <ColumnChart
            items={(stats?.sessionsPerDay ?? []).map((day) => ({
              label: day.date.slice(8, 10) + '/' + day.date.slice(5, 7),
              value: day.total,
            }))}
            emptyLabel="Chưa có suất chiếu nào trong 14 ngày tới"
          />
        </Panel>
        <Panel title="Trạng thái bán vé (suất đã xuất bản)">
          <StackedBar
            items={salesStates.map((state) => ({
              label: statusLabel(state),
              value: stats?.salesStates[state] ?? 0,
              color: statusColors[statusTone(state)],
            }))}
          />
          <div className="mt-5">
            <p className="mb-2 text-xs font-bold text-[#6b7080]">Trạng thái xuất bản</p>
            <StackedBar items={statusCountDatums(stats?.counts.sessions ?? {})} />
          </div>
        </Panel>
      </div>
      <Toolbar>
        <div className="flex items-end gap-1.5">
          <button type="button" className="admin-button admin-button-secondary" aria-label="Ngày trước" onClick={() => setDate(shiftDate(date, -1))}>‹</button>
          <Field label="Ngày chiếu" className="w-44">
            <input type="date" className={inputClass} value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
          </Field>
          <button type="button" className="admin-button admin-button-secondary" aria-label="Ngày sau" onClick={() => setDate(shiftDate(date, 1))}>›</button>
          <button type="button" className="admin-button admin-button-secondary" onClick={() => setDate(localDateValue())}>Hôm nay</button>
        </div>
        <Field label="Rạp" className="w-56">
          <select className={inputClass} value={venueId} onChange={(event) => setVenueId(event.target.value)}>
            <option value="">Tất cả rạp</option>
            {(venues.data?.data ?? []).map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
          </select>
        </Field>
        <StatusSelect value={status} onChange={setStatus} />
        <Field label="Bán vé" className="w-40">
          <select className={inputClass} value={salesState} onChange={(event) => setSalesState(event.target.value as AdminCinemaSalesState | '')}>
            <option value="">Tất cả</option>
            {salesStates.map((state) => <option key={state} value={state}>{statusLabel(state)}</option>)}
          </select>
        </Field>
      </Toolbar>
      <ErrorNotice error={sessions.error} />
      {jumpNotice && (
        <div className="mb-3">
          <Notice tone="success">{jumpNotice}</Notice>
        </div>
      )}
      <Tabs
        label="Chế độ xem"
        value={view}
        onChange={setView}
        tabs={[
          { value: 'timeline', label: 'Dòng thời gian theo phòng' },
          { value: 'table', label: 'Bảng', count: rows.length },
        ]}
      />
      {view === 'timeline' ? (
        <Panel padded>
          {sessions.loading && !rows.length ? <LoadingRows /> : <SessionTimeline sessions={rows} from={range.from} />}
        </Panel>
      ) : (
        <Panel padded={false}>
          <SessionTable sessions={rows} loading={sessions.loading} canManage={canManage} onChanged={refresh} onEdit={setEditing} />
        </Panel>
      )}
      {sessions.data?.page.nextCursor && (
        <div className="mt-3"><Notice tone="warning">Ngày này có hơn 200 suất chiếu; hãy lọc theo rạp để xem đầy đủ.</Notice></div>
      )}
      {editing && (
        <SessionFormDrawer
          session={editing === 'new' ? null : editing}
          defaultStart={editing === 'new' ? new Date(`${date}T18:00:00`).toISOString() : undefined}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null)
            // Keep the saved session visible: jump to its day when it falls outside the filter.
            const savedDate = localDateValue(new Date(saved.startsAt))
            if (savedDate !== date) {
              setDate(savedDate)
              setJumpNotice(
                `Suất chiếu đã được lưu vào ngày ${new Date(saved.startsAt).toLocaleDateString('vi-VN')} — lịch đã chuyển sang ngày này.`,
              )
            } else {
              setJumpNotice('')
            }
            refresh()
          }}
        />
      )}
    </section>
  )
}

const blockColors: Record<string, string> = {
  open: '#1baf7a',
  closed: '#034ea2',
  cancelled: '#d03b3b',
}

function SessionTimeline({ sessions, from }: { sessions: AdminCinemaSession[]; from: string }) {
  const dayStart = new Date(from).getTime()
  const dayMs = 24 * 60 * 60 * 1000
  const groups = useMemo(() => {
    const map = new Map<string, { label: string; sessions: AdminCinemaSession[] }>()
    for (const session of sessions) {
      const key = session.auditoriumId
      const entry = map.get(key) ?? { label: `${session.venueName} · ${session.auditoriumCode}`, sessions: [] }
      entry.sessions.push(session)
      map.set(key, entry)
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'vi'))
  }, [sessions])
  if (!sessions.length) {
    return <EmptyState title="Không có suất chiếu trong ngày này" body="Chọn ngày khác hoặc tạo suất chiếu mới." />
  }
  const hours = [0, 3, 6, 9, 12, 15, 18, 21, 24]
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="ml-48 flex justify-between text-[10px] text-[#8a90a0]">
          {hours.map((hour) => <span key={hour}>{String(hour).padStart(2, '0')}:00</span>)}
        </div>
        <div className="mt-1 space-y-2">
          {groups.map((group) => (
            <div key={group.label} className="flex items-center gap-2">
              <span className="w-46 w-[184px] shrink-0 truncate text-xs font-bold text-[#3b4152]" title={group.label}>{group.label}</span>
              <div className="relative h-10 flex-1 rounded-lg bg-[#f4f6fa]">
                {group.sessions.map((session) => {
                  const start = Math.max(0, new Date(session.startsAt).getTime() - dayStart)
                  const end = Math.min(dayMs, new Date(session.endsAt).getTime() - dayStart)
                  const left = (start / dayMs) * 100
                  const width = Math.max(1.2, ((end - start) / dayMs) * 100)
                  const draft = session.status !== 'published'
                  return (
                    <a
                      key={session.id}
                      href={`/admin/cinema/schedules/${encodeURIComponent(session.id)}`}
                      title={`${session.movieSlug} · ${formatTimeVi(session.startsAt)}–${formatTimeVi(session.endsAt)} · ${statusLabel(session.status)} · ${statusLabel(session.salesState)}`}
                      className="absolute top-1 bottom-1 overflow-hidden rounded-md px-1.5 text-[10px] font-bold leading-8 text-white hover:opacity-90"
                      style={{
                        left: `${left}%`,
                        width: `${width}%`,
                        background: draft ? '#9aa1b1' : blockColors[session.salesState],
                        backgroundImage: draft ? 'repeating-linear-gradient(45deg, transparent 0 6px, rgba(255,255,255,.25) 6px 12px)' : undefined,
                      }}
                    >
                      {formatTimeVi(session.startsAt)} {session.movieSlug}
                    </a>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
        <ul className="mt-4 flex flex-wrap gap-4 text-xs text-[#6b7080]">
          <li><Dot color="#9aa1b1" /> Nháp / chờ duyệt</li>
          <li><Dot color={blockColors.open!} /> Đang mở bán</li>
          <li><Dot color={blockColors.closed!} /> Đã xuất bản, đóng bán</li>
          <li><Dot color={blockColors.cancelled!} /> Đã hủy</li>
        </ul>
      </div>
    </div>
  )
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="mr-1 inline-block size-2.5 rounded-sm align-middle" style={{ background: color }} />
}

function SessionTable({
  sessions,
  loading,
  canManage,
  onChanged,
  onEdit,
}: {
  sessions: AdminCinemaSession[]
  loading: boolean
  canManage: boolean
  onChanged: () => void
  onEdit: (session: AdminCinemaSession) => void
}) {
  return (
    <DataTable
      rows={sessions}
      loading={loading}
      rowKey={(row) => row.id}
      onRowClick={(row) => window.location.assign(`/admin/cinema/schedules/${encodeURIComponent(row.id)}`)}
      caption="Danh sách suất chiếu"
      empty={<div className="p-6"><EmptyState title="Không có suất chiếu" /></div>}
      columns={[
        { key: 'time', header: 'Giờ chiếu', render: (row) => <span className="font-bold tabular-nums">{formatTimeVi(row.startsAt, row.timezone)}–{formatTimeVi(row.endsAt, row.timezone)}</span> },
        { key: 'movie', header: 'Phim', render: (row) => <><p className="font-bold text-[#1f2433]">{row.movieSlug}</p><Mono>{row.formatSlug}</Mono></> },
        { key: 'room', header: 'Rạp / phòng', render: (row) => <span className="text-xs">{row.venueName}<br /><Mono>{row.auditoriumCode} · {row.seatCount} ghế</Mono></span> },
        { key: 'status', header: 'Xuất bản', render: (row) => <CinemaStatusBadge status={row.status} /> },
        { key: 'sales', header: 'Bán vé', render: (row) => <CinemaStatusBadge status={row.salesState} /> },
        {
          key: 'actions',
          header: <span className="sr-only">Thao tác</span>,
          align: 'right',
          render: (row) => (
            <div className="flex justify-end">
              <SessionActions session={row} canManage={canManage} onChanged={onChanged} onEdit={() => onEdit(row)} />
            </div>
          ),
        },
      ]}
    />
  )
}

const salesActionCopy: Record<'open_sales' | 'close_sales' | 'cancel', { label: string; title: string; body: string; danger?: boolean }> = {
  open_sales: { label: 'Mở bán', title: 'Mở bán vé cho suất này?', body: 'Khách hàng có thể đặt vé ngay sau khi mở bán.' },
  close_sales: { label: 'Đóng bán', title: 'Tạm đóng bán vé?', body: 'Khách hàng sẽ không đặt được vé mới cho suất này. Có thể mở bán lại nếu suất chưa bắt đầu.' },
  cancel: { label: 'Hủy suất', title: 'Hủy suất chiếu?', body: 'Không thể hoàn tác. Vé đã bán cần được xử lý hoàn tiền theo quy trình đặt vé.', danger: true },
}

const cancelReasons = [
  { value: 'operational', label: 'Sự cố vận hành' },
  { value: 'technical', label: 'Sự cố kỹ thuật' },
  { value: 'distributor', label: 'Yêu cầu nhà phát hành' },
  { value: 'low-demand', label: 'Ít khách đặt' },
  { value: 'scheduling-error', label: 'Nhập lịch sai' },
]

function SessionActions({
  session,
  canManage,
  onChanged,
  onEdit,
  size = 'sm',
}: {
  session: AdminCinemaSession
  canManage: boolean
  onChanged: (action: string) => void
  onEdit?: () => void
  size?: 'sm' | 'md'
}) {
  const [pending, setPending] = useState<'open_sales' | 'close_sales' | 'cancel' | null>(null)
  const [reason, setReason] = useState('operational')
  const mutation = useAdminMutation()
  if (!canManage) return null
  const upcoming = new Date(session.startsAt).getTime() > Date.now()
  const salesActions: Array<'open_sales' | 'close_sales' | 'cancel'> =
    session.status !== 'published'
      ? []
      : session.salesState === 'closed'
        ? [...(upcoming ? (['open_sales'] as const) : []), 'cancel']
        : session.salesState === 'open'
          ? ['close_sales', 'cancel']
          : []
  const sizeClass = size === 'sm' ? 'admin-button-sm' : ''
  const run = (action: AdminCinemaSessionAction, reasonCode?: string) =>
    commandAdminCinemaSession(session.id, {
      action,
      expectedUpdatedAt: session.updatedAt,
      ...(reasonCode ? { reasonCode } : {}),
    })

  return (
    <>
      <WorkflowActions
        size={size}
        status={session.status}
        publishedAt={session.publishedAt}
        canManage={canManage}
        onCommand={(action) => run(action)}
        onDelete={() => deleteAdminCinemaSession(session.id, session.updatedAt)}
        onDone={onChanged}
        extra={
          <>
            {onEdit && (session.status === 'draft' || session.status === 'changes_requested') && (
              <button type="button" className={`admin-button admin-button-secondary ${sizeClass}`} onClick={(event) => { event.stopPropagation(); onEdit() }}>
                Sửa
              </button>
            )}
            {salesActions.map((action) => (
              <button
                key={action}
                type="button"
                className={`admin-button ${action === 'cancel' ? 'admin-button-danger' : action === 'open_sales' ? 'admin-button-blue' : 'admin-button-secondary'} ${sizeClass}`}
                onClick={(event) => {
                  event.stopPropagation()
                  mutation.setError(null)
                  setPending(action)
                }}
              >
                {salesActionCopy[action].label}
              </button>
            ))}
          </>
        }
      />
      <ConfirmDialog
        open={Boolean(pending)}
        title={pending ? salesActionCopy[pending].title : ''}
        body={pending ? salesActionCopy[pending].body : undefined}
        confirmLabel={pending ? salesActionCopy[pending].label : ''}
        tone={pending && salesActionCopy[pending].danger ? 'danger' : 'primary'}
        pending={mutation.pending}
        error={mutation.error}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return
          const action = pending
          void mutation.run(() => run(action, action === 'cancel' ? reason : undefined)).then((result) => {
            if (result) {
              setPending(null)
              onChanged(action)
            }
          })
        }}
      >
        {pending === 'cancel' && (
          <Field label="Lý do hủy" required>
            <select className={inputClass} value={reason} onChange={(event) => setReason(event.target.value)}>
              {cancelReasons.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
        )}
      </ConfirmDialog>
    </>
  )
}

function SessionDetail({ sessionId, permissions }: { sessionId: string; permissions: AdminPermission[] }) {
  const canManage = hasPermission(permissions, 'cinema.sessions.manage')
  const session = useAdminResource(() => readAdminCinemaSession(sessionId), [sessionId], 'Không tải được suất chiếu.')
  const [editing, setEditing] = useState(false)
  const [auditKey, setAuditKey] = useState(0)
  const data = session.data?.data
  const refresh = () => {
    session.reload()
    setAuditKey((value) => value + 1)
  }
  if (session.loading && !data) {
    return <section><PageHeader backHref="/admin/cinema/schedules" backLabel="Lịch chiếu" title="Đang tải suất chiếu…" /><LoadingRows /></section>
  }
  if (!data) {
    return <section><PageHeader backHref="/admin/cinema/schedules" backLabel="Lịch chiếu" title="Không tìm thấy suất chiếu" /><ErrorNotice error={session.error || 'Suất chiếu có thể đã bị xóa.'} /></section>
  }
  return (
    <section>
      <PageHeader
        backHref="/admin/cinema/schedules"
        backLabel="Lịch chiếu"
        eyebrow={`${data.venueName} · ${data.auditoriumCode}`}
        title={<span className="flex flex-wrap items-center gap-3">{data.movieSlug} <CinemaStatusBadge status={data.status} /> <CinemaStatusBadge status={data.salesState} /></span>}
        description={`${formatDateTimeVi(data.startsAt, data.timezone)} – ${formatTimeVi(data.endsAt, data.timezone)} (${data.timezone})`}
        actions={
          <SessionActions
            size="md"
            session={data}
            canManage={canManage}
            onEdit={() => setEditing(true)}
            onChanged={(action) => (action === 'delete' ? window.location.assign('/admin/cinema/schedules') : refresh())}
          />
        }
      />
      <ErrorNotice error={session.error} />
      {data.status !== 'published' && new Date(data.startsAt).getTime() <= Date.now() && (
        <div className="mb-4"><Notice tone="warning">Suất chiếu đã qua thời điểm bắt đầu nên không thể xuất bản.</Notice></div>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel title="Chi tiết suất chiếu">
          <DetailList
            items={[
              ['Phim (slug)', data.movieSlug],
              ['Định dạng', data.formatSlug],
              ['Rạp', `${data.venueName} · ${data.cityName}`],
              ['Phòng chiếu', `${data.auditoriumCode} · ${data.auditoriumName}`],
              ['Sơ đồ ghế', `Phiên bản ${data.layoutVersion} · ${data.seatCount} ghế`],
              ['Phiên bản suất', String(data.version)],
              ['Bắt đầu', formatDateTimeVi(data.startsAt, data.timezone)],
              ['Kết thúc', formatDateTimeVi(data.endsAt, data.timezone)],
              ['Xuất bản lúc', formatDateTimeVi(data.publishedAt)],
              ['Cập nhật', formatDateTimeVi(data.updatedAt)],
            ]}
          />
        </Panel>
        <Panel title="Lịch sử thay đổi">
          <CinemaAuditList entityType="sessions" entityId={data.id} reloadKey={auditKey} />
        </Panel>
      </div>
      {editing && (
        <SessionFormDrawer
          session={data}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            refresh()
          }}
        />
      )}
    </section>
  )
}

/* ---------------------------------------------------------------- pricing */

function PricingWorkspace({ permissions }: { permissions: AdminPermission[] }) {
  const canManage = hasPermission(permissions, 'cinema.pricing.manage')
  const canPublish = hasPermission(permissions, 'cinema.pricing.publish')
  const [tab, setTab] = useState<'rules' | 'classes'>('rules')
  const [editing, setEditing] = useState<AdminCinemaPriceRule | 'new' | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const overview = useAdminResource(() => readAdminCinemaOverview(), [reloadKey], 'Không tải được số liệu tổng quan.')
  const counts = overview.data?.data.counts
  return (
    <section>
      <PageHeader
        eyebrow="Vận hành rạp"
        title="Giá vé"
        description="Quản lý hạng vé và quy tắc giá theo rạp, ngày trong tuần, khung giờ và định dạng. Giá đã xuất bản không sửa trực tiếp mà tạo bản sửa đổi."
        actions={
          canManage && tab === 'rules' ? (
            <button type="button" className="admin-button admin-button-primary" onClick={() => setEditing('new')}>
              + Thêm quy tắc giá
            </button>
          ) : null
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Quy tắc giá đang áp dụng" value={formatNumber(counts?.pricingRules.published ?? null)} />
        <StatCard label="Quy tắc nháp / chờ duyệt" value={counts ? formatNumber(counts.pricingRules.draft + counts.pricingRules.in_review + counts.pricingRules.changes_requested) : '—'} accent="#f58020" />
        <StatCard label="Hạng vé đã xuất bản" value={formatNumber(counts?.ticketClasses.published ?? null)} accent="#1baf7a" />
        <StatCard label="Quy tắc đã lưu trữ" value={formatNumber(counts?.pricingRules.archived ?? null)} accent="#9aa1b1" />
      </div>
      {counts && (
        <div className="mb-6">
          <Panel title="Trạng thái quy tắc giá"><StackedBar items={statusCountDatums(counts.pricingRules)} /></Panel>
        </div>
      )}
      <Tabs
        label="Giá vé"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'rules', label: 'Quy tắc giá' },
          { value: 'classes', label: 'Hạng vé' },
        ]}
      />
      {tab === 'rules' ? (
        <PriceRuleList
          canManage={canManage}
          canPublish={canPublish}
          reloadKey={reloadKey}
          onEdit={setEditing}
          onChanged={() => setReloadKey((value) => value + 1)}
        />
      ) : (
        <TicketClassManager canManage={canManage} canPublish={canPublish} />
      )}
      {editing && (
        <PriceRuleDrawer
          rule={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setReloadKey((value) => value + 1)
          }}
        />
      )}
    </section>
  )
}

function PriceRuleList({
  canManage,
  canPublish,
  reloadKey,
  onEdit,
  onChanged,
}: {
  canManage: boolean
  canPublish: boolean
  reloadKey: number
  onEdit: (rule: AdminCinemaPriceRule) => void
  onChanged: () => void
}) {
  const [venueId, setVenueId] = useState('')
  const [ticketClassId, setTicketClassId] = useState('')
  const [status, setStatus] = useState<AdminCinemaStatus | ''>('')
  const [dayOfWeek, setDayOfWeek] = useState('')
  const pager = useCursorPager()
  const venues = useAdminResource(() => listAdminCinemaVenues({ limit: 50 }), [], 'Không tải được danh sách rạp.')
  const classes = useAdminResource(() => listAdminCinemaTicketClasses({ limit: 100 }), [], 'Không tải được hạng vé.')
  const rules = useAdminResource(
    () =>
      listAdminCinemaPriceRules({
        limit: 25,
        ...(venueId ? { venueId } : {}),
        ...(ticketClassId ? { ticketClassId } : {}),
        ...(status ? { status } : {}),
        ...(dayOfWeek ? { dayOfWeek: Number(dayOfWeek) } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [venueId, ticketClassId, status, dayOfWeek, pager.cursor, reloadKey],
    'Không tải được quy tắc giá.',
  )
  const rows = rules.data?.data ?? []
  const [revising, setRevising] = useState<AdminCinemaPriceRule | null>(null)
  const revise = useAdminMutation()
  const pageCounts = countStatuses(rows)

  return (
    <>
      <Toolbar>
        <Field label="Rạp" className="w-52">
          <select className={inputClass} value={venueId} onChange={(event) => { setVenueId(event.target.value); pager.reset() }}>
            <option value="">Tất cả rạp</option>
            {(venues.data?.data ?? []).map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
          </select>
        </Field>
        <Field label="Hạng vé" className="w-48">
          <select className={inputClass} value={ticketClassId} onChange={(event) => { setTicketClassId(event.target.value); pager.reset() }}>
            <option value="">Tất cả hạng vé</option>
            {(classes.data?.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Ngày" className="w-36">
          <select className={inputClass} value={dayOfWeek} onChange={(event) => { setDayOfWeek(event.target.value); pager.reset() }}>
            <option value="">Tất cả</option>
            {weekdayLabels.map((label, day) => <option key={day} value={day}>{label}</option>)}
          </select>
        </Field>
        <StatusSelect value={status} onChange={(value) => { setStatus(value); pager.reset() }} />
      </Toolbar>
      <ErrorNotice error={rules.error} />
      <Panel padded={false}>
        <DataTable
          rows={rows}
          loading={rules.loading}
          rowKey={(row) => row.id}
          caption="Danh sách quy tắc giá"
          empty={<div className="p-6"><EmptyState title="Chưa có quy tắc giá" body="Tạo hạng vé, xuất bản rạp rồi thêm quy tắc giá." /></div>}
          columns={[
            { key: 'venue', header: 'Rạp', render: (row) => <span className="text-xs font-bold">{row.venueName}</span> },
            { key: 'class', header: 'Hạng vé', render: (row) => <><p className="font-bold text-[#1f2433]">{row.ticketClassLabel}</p><Mono>{row.formatSlug ?? 'mọi định dạng'} · v{row.version}</Mono></> },
            { key: 'when', header: 'Áp dụng', render: (row) => <span className="text-xs">{weekdayLabels[row.dayOfWeek]} · {row.startsLocalTime}–{row.endsLocalTime}<br /><span className="text-[#8a90a0]">{row.validFrom} → {row.validUntil ?? 'không giới hạn'}</span></span> },
            { key: 'amount', header: 'Giá', align: 'right', render: (row) => <span><strong>{formatMoney(row.amount, row.currency)}</strong>{row.feeAmount !== '0' && <span className="block text-[11px] text-[#8a90a0]">+ phí {formatMoney(row.feeAmount, row.currency)}</span>}</span> },
            { key: 'status', header: 'Trạng thái', render: (row) => <CinemaStatusBadge status={row.status} /> },
            {
              key: 'actions',
              header: <span className="sr-only">Thao tác</span>,
              align: 'right',
              render: (row) => (
                <div className="flex justify-end">
                  <WorkflowActions
                    status={row.status}
                    publishedAt={row.publishedAt}
                    canManage={canManage}
                    canPublish={canPublish}
                    onCommand={(action) => commandAdminCinemaPriceRule(row.id, { action, expectedUpdatedAt: row.updatedAt })}
                    onDelete={() => deleteAdminCinemaPriceRule(row.id, row.updatedAt)}
                    onDone={onChanged}
                    extra={
                      <>
                        {canManage && (row.status === 'draft' || row.status === 'changes_requested') && (
                          <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => onEdit(row)}>Sửa</button>
                        )}
                        {canManage && row.status === 'published' && !row.hasNewerVersion && (
                          <button type="button" className="admin-button admin-button-blue admin-button-sm" onClick={() => { revise.setError(null); setRevising(row) }}>Tạo bản sửa đổi</button>
                        )}
                      </>
                    }
                  />
                </div>
              ),
            },
          ]}
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(rules.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(rules.data?.page.nextCursor)}
          summary={`${rows.length} quy tắc · ${pageCounts.published ?? 0} đang áp dụng · ${pageCounts.draft ?? 0} nháp`}
        />
      </Panel>
      <ConfirmDialog
        open={Boolean(revising)}
        title="Tạo bản sửa đổi giá?"
        body="Hệ thống tạo một bản nháp mới (phiên bản tiếp theo) sao chép từ quy tắc này. Giá hiện tại vẫn áp dụng cho đến khi bản mới được xuất bản; khi đó bản cũ tự động được lưu trữ."
        confirmLabel="Tạo bản sửa đổi"
        pending={revise.pending}
        error={revise.error}
        onCancel={() => setRevising(null)}
        onConfirm={() => {
          if (!revising) return
          const source = revising
          void revise.run(() => reviseAdminCinemaPriceRule(source.id, source.updatedAt)).then((result) => {
            if (result) {
              setRevising(null)
              onChanged()
              onEdit(result.data)
            }
          })
        }}
      />
    </>
  )
}
