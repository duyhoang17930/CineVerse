import { useState } from 'react'
import { listAdminCinemaVenues, type AdminPermission } from '../../api/admin'
import {
  commandAdminCinemaVenue,
  deleteAdminCinemaVenue,
  listAdminCinemaCities,
  readAdminCinemaOverview,
  readAdminCinemaVenueManage,
  type AdminCinemaStatus,
} from '../../api/admin-cinema'
import {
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
  formatNumber,
  inputClass,
  useAdminResource,
  useCursorPager,
} from './ui'
import { AuditoriumManager } from './cinema/AuditoriumManager'
import { CityManager } from './cinema/CityManager'
import { VenueGalleryManager } from './cinema/VenueGalleryManager'
import { VenueFormDrawer } from './cinema/VenueForm'
import {
  Chips,
  CinemaAuditList,
  CinemaStatusBadge,
  StatusSelect,
  WorkflowActions,
  formatDateTimeVi,
  hasPermission,
  statusCountDatums,
  statusLabel,
} from './cinema/shared'

export function CinemaVenueWorkspace({
  venueId,
  permissions = [],
}: {
  venueId?: string
  permissions?: AdminPermission[]
}) {
  return venueId ? (
    <VenueDetailView venueId={venueId} permissions={permissions} />
  ) : (
    <VenueDirectory permissions={permissions} />
  )
}

function VenueDirectory({ permissions }: { permissions: AdminPermission[] }) {
  const [tab, setTab] = useState<'venues' | 'cities'>('venues')
  const [creating, setCreating] = useState(false)
  const canManage = hasPermission(permissions, 'cinema.venues.manage')
  const overview = useAdminResource(() => readAdminCinemaOverview(), [], 'Không tải được số liệu tổng quan.')
  const counts = overview.data?.data.counts
  const [venueReload, setVenueReload] = useState(0)

  return (
    <section>
      <PageHeader
        eyebrow="Vận hành rạp"
        title="Rạp chiếu và thành phố"
        description="Quản lý thành phố, rạp, liên hệ, tiện ích, phòng chiếu và sơ đồ ghế theo quy trình nháp → duyệt → xuất bản → lưu trữ."
        actions={
          canManage && tab === 'venues' ? (
            <button type="button" className="admin-button admin-button-primary" onClick={() => setCreating(true)}>
              + Thêm rạp
            </button>
          ) : null
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rạp đã xuất bản" value={formatNumber(counts?.venues.published ?? null)} hint={`${counts ? counts.venues.draft + counts.venues.in_review + counts.venues.changes_requested : '—'} rạp đang soạn/duyệt`} />
        <StatCard label="Thành phố đã xuất bản" value={formatNumber(counts?.cities.published ?? null)} accent="#f58020" />
        <StatCard label="Phòng chiếu đã xuất bản" value={formatNumber(counts?.auditoriums.published ?? null)} accent="#1baf7a" />
        <StatCard label="Tổng số ghế đang hoạt động" value={formatNumber(overview.data?.data.publishedSeats ?? null)} hint="Theo phiên bản sơ đồ mới nhất đã xuất bản" accent="#eda100" />
      </div>
      {counts && (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Panel title="Trạng thái rạp">
            <StackedBar items={statusCountDatums(counts.venues)} />
          </Panel>
          <Panel title="Trạng thái phòng chiếu">
            <StackedBar items={statusCountDatums(counts.auditoriums)} />
          </Panel>
        </div>
      )}
      <Tabs
        label="Danh mục rạp"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'venues', label: 'Rạp', ...(counts ? { count: Object.values(counts.venues).reduce((a, b) => a + b, 0) } : {}) },
          { value: 'cities', label: 'Thành phố', ...(counts ? { count: Object.values(counts.cities).reduce((a, b) => a + b, 0) } : {}) },
        ]}
      />
      {tab === 'venues' ? (
        <VenueList reloadKey={venueReload} />
      ) : (
        <CityManager canManage={canManage} onChanged={overview.reload} />
      )}
      {creating && (
        <VenueFormDrawer
          venue={null}
          onClose={() => setCreating(false)}
          onSaved={(id) => {
            setCreating(false)
            setVenueReload((value) => value + 1)
            window.location.assign(`/admin/cinema/venues/${encodeURIComponent(id)}`)
          }}
        />
      )}
    </section>
  )
}

function VenueList({ reloadKey }: { reloadKey: number }) {
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const [citySlug, setCitySlug] = useState('')
  const [status, setStatus] = useState<AdminCinemaStatus | ''>('')
  const pager = useCursorPager()
  const cities = useAdminResource(() => listAdminCinemaCities({ limit: 100 }), [], 'Không tải được thành phố.')
  const venues = useAdminResource(
    () =>
      listAdminCinemaVenues({
        limit: 20,
        ...(citySlug ? { citySlug } : {}),
        ...(status ? { status } : {}),
        ...(q ? { q } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [citySlug, status, q, pager.cursor, reloadKey],
    'Không tải được danh sách rạp.',
  )
  const rows = venues.data?.data ?? []
  const open = (id: string) => window.location.assign(`/admin/cinema/venues/${encodeURIComponent(id)}`)

  return (
    <>
      <Toolbar>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            setQ(qInput.trim())
            pager.reset()
          }}
        >
          <Field label="Tìm rạp hoặc thành phố" className="w-60">
            <input className={inputClass} maxLength={100} value={qInput} onChange={(event) => setQInput(event.target.value)} />
          </Field>
          <Field label="Thành phố" className="w-48">
            <select className={inputClass} value={citySlug} onChange={(event) => { setCitySlug(event.target.value); pager.reset() }}>
              <option value="">Tất cả thành phố</option>
              {(cities.data?.data ?? []).map((city) => <option key={city.id} value={city.slug}>{city.name}</option>)}
            </select>
          </Field>
          <StatusSelect value={status} onChange={(value) => { setStatus(value); pager.reset() }} />
          <button className="admin-button admin-button-secondary" type="submit">Lọc</button>
          {(q || citySlug || status) && (
            <button type="button" className="admin-button admin-button-secondary" onClick={() => { setQ(''); setQInput(''); setCitySlug(''); setStatus(''); pager.reset() }}>
              Xóa bộ lọc
            </button>
          )}
        </form>
      </Toolbar>
      <ErrorNotice error={venues.error} />
      <Panel padded={false}>
        <DataTable
          rows={rows}
          loading={venues.loading}
          rowKey={(row) => row.id}
          onRowClick={(row) => open(row.id)}
          caption="Danh sách rạp"
          empty={<div className="p-6"><EmptyState title="Không có rạp nào" body="Thử từ khóa hoặc trạng thái khác, hoặc thêm rạp mới." /></div>}
          columns={[
            {
              key: 'venue',
              header: 'Rạp',
              render: (row) => (
                <>
                  <a href={`/admin/cinema/venues/${encodeURIComponent(row.id)}`} className="font-bold text-[#034ea2] hover:underline" onClick={(event) => event.stopPropagation()}>
                    {row.name}
                  </a>
                  <p><Mono>{row.slug}</Mono></p>
                </>
              ),
            },
            { key: 'city', header: 'Thành phố', render: (row) => row.cityName },
            { key: 'status', header: 'Trạng thái', render: (row) => <CinemaStatusBadge status={row.status} /> },
            { key: 'updated', header: 'Cập nhật', render: (row) => <span className="text-xs">{formatDateTimeVi(row.updatedAt)}</span> },
            { key: 'open', header: <span className="sr-only">Mở</span>, align: 'right', render: () => <span className="text-xs font-bold text-[#034ea2]">Quản lý →</span> },
          ]}
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(venues.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(venues.data?.page.nextCursor)}
          summary={venues.loading ? 'Đang tải…' : `${rows.length} rạp trên trang này`}
        />
      </Panel>
    </>
  )
}

function VenueDetailView({ venueId, permissions }: { venueId: string; permissions: AdminPermission[] }) {
  const venue = useAdminResource(() => readAdminCinemaVenueManage(venueId), [venueId], 'Không tải được thông tin rạp.')
  const [editing, setEditing] = useState(false)
  const [auditKey, setAuditKey] = useState(0)
  const canManage = hasPermission(permissions, 'cinema.venues.manage')
  const canManageLayouts = hasPermission(permissions, 'cinema.layouts.manage')
  const data = venue.data?.data
  const refresh = () => {
    venue.reload()
    setAuditKey((value) => value + 1)
  }

  if (venue.loading && !data) {
    return (
      <section>
        <PageHeader backHref="/admin/cinema/venues" backLabel="Danh sách rạp" title="Đang tải rạp…" />
        <LoadingRows rows={6} />
      </section>
    )
  }
  if (!data) {
    return (
      <section>
        <PageHeader backHref="/admin/cinema/venues" backLabel="Danh sách rạp" title="Không tìm thấy rạp" />
        <ErrorNotice error={venue.error || 'Rạp có thể đã bị xóa hoặc quyền truy cập đã thay đổi.'} />
      </section>
    )
  }

  const totalSeats = data.auditoriums.reduce(
    (total, auditorium) => total + (auditorium.layouts.find((layout) => layout.status === 'published')?.seatCount ?? 0),
    0,
  )
  const editable = canManage && data.status !== 'archived' && data.status !== 'in_review'

  return (
    <section>
      <PageHeader
        backHref="/admin/cinema/venues"
        backLabel="Danh sách rạp"
        eyebrow={`${data.cityName} · ${data.timezone}`}
        title={<span className="flex flex-wrap items-center gap-3">{data.name} <CinemaStatusBadge status={data.status} /></span>}
        description={<Mono>{data.slug}</Mono>}
        actions={
          <WorkflowActions
            size="md"
            status={data.status}
            publishedAt={data.publishedAt}
            canManage={canManage}
            onCommand={(action) => commandAdminCinemaVenue(data.id, { action, expectedUpdatedAt: data.updatedAt })}
            onDelete={() => deleteAdminCinemaVenue(data.id, data.updatedAt)}
            onDone={(action) => (action === 'delete' ? window.location.assign('/admin/cinema/venues') : refresh())}
            extra={
              editable ? (
                <button type="button" className="admin-button admin-button-secondary" onClick={() => setEditing(true)}>
                  Sửa thông tin
                </button>
              ) : null
            }
          />
        }
      />
      <ErrorNotice error={venue.error} />
      {data.cityStatus !== 'published' && data.status !== 'published' && (
        <div className="mb-4">
          <Notice tone="warning">Thành phố "{data.cityName}" đang ở trạng thái {statusLabel(data.cityStatus).toLowerCase()}. Hãy xuất bản thành phố trước khi xuất bản rạp.</Notice>
        </div>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Phòng chiếu" value={data.auditoriums.length} hint={`${data.auditoriums.filter((a) => a.status === 'published').length} đã xuất bản`} />
        <StatCard label="Ghế đang hoạt động" value={formatNumber(totalSeats)} accent="#f58020" />
        <StatCard label="Suất chiếu sắp tới" value={data.upcomingSessionCount} accent="#1baf7a" href={`/admin/cinema/schedules`} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Panel title="Thông tin rạp">
            <DetailList
              items={[
                ['Địa chỉ', data.address],
                ['Điện thoại', data.phone || 'Chưa có'],
                ['Website', data.websiteUrl ? <a className="text-[#034ea2] hover:underline" href={data.websiteUrl} target="_blank" rel="noreferrer">{data.websiteUrl}</a> : 'Chưa có'],
                ['Thành phố', `${data.cityName} (${statusLabel(data.cityStatus)})`],
                ['Tiện ích', <Chips key="f" items={data.facilities.map((item) => item.name)} />],
                [
                  'Liên hệ bổ sung',
                  data.contacts.length ? (
                    <ul key="c" className="space-y-1">
                      {data.contacts.map((contact, index) => (
                        <li key={index}><span className="text-[#6b7080]">{contact.label}:</span> {contact.value}</li>
                      ))}
                    </ul>
                  ) : 'Chưa có',
                ],
              ]}
            />
          </Panel>
          <AuditoriumManager venue={data} canManage={canManageLayouts} onChanged={refresh} />
          <VenueGalleryManager venue={data} canManage={canManage} onChanged={() => setAuditKey((value) => value + 1)} />
        </div>
        <aside className="space-y-5">
          <Panel title="Xuất bản">
            <DetailList
              items={[
                ['Xuất bản lúc', formatDateTimeVi(data.publishedAt)],
                ['Tạo lúc', formatDateTimeVi(data.createdAt)],
                ['Cập nhật', formatDateTimeVi(data.updatedAt)],
              ]}
            />
          </Panel>
          <Panel title="Lịch sử thay đổi">
            <CinemaAuditList entityType="venues" entityId={data.id} reloadKey={auditKey} />
          </Panel>
        </aside>
      </div>
      {editing && (
        <VenueFormDrawer
          venue={data}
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
