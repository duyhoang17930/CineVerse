import { useState, type FormEvent } from 'react'
import {
  commandAdminCinemaCity,
  createAdminCinemaCity,
  deleteAdminCinemaCity,
  listAdminCinemaCities,
  updateAdminCinemaCity,
  type AdminCinemaCity,
  type AdminCinemaStatus,
} from '../../../api/admin-cinema'
import {
  DataTable,
  Drawer,
  ErrorNotice,
  Field,
  FormGrid,
  Mono,
  Notice,
  Pager,
  Panel,
  Toolbar,
  inputClass,
  useAdminMutation,
  useAdminResource,
  useCursorPager,
} from '../ui'
import { CinemaStatusBadge, StatusSelect, WorkflowActions, formatDateTimeVi, slugify } from './shared'

const timezones = ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'UTC']

export function CityManager({ canManage, onChanged }: { canManage: boolean; onChanged?: () => void }) {
  const [status, setStatus] = useState<AdminCinemaStatus | ''>('')
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const pager = useCursorPager()
  const [editing, setEditing] = useState<AdminCinemaCity | 'new' | null>(null)
  const cities = useAdminResource(
    () =>
      listAdminCinemaCities({
        limit: 25,
        ...(status ? { status } : {}),
        ...(q ? { q } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [status, q, pager.cursor],
    'Không tải được danh sách thành phố.',
  )
  const rows = cities.data?.data ?? []
  const refresh = () => {
    cities.reload()
    onChanged?.()
  }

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
          <Field label="Tìm thành phố" className="w-56">
            <input className={inputClass} value={qInput} maxLength={100} onChange={(event) => setQInput(event.target.value)} />
          </Field>
          <StatusSelect value={status} onChange={(value) => { setStatus(value); pager.reset() }} />
          <button className="admin-button admin-button-secondary" type="submit">Lọc</button>
        </form>
        {canManage && (
          <button type="button" className="admin-button admin-button-primary ml-auto" onClick={() => setEditing('new')}>
            + Thêm thành phố
          </button>
        )}
      </Toolbar>
      <ErrorNotice error={cities.error} />
      <Panel title="Thành phố" description="Thành phố phải được xuất bản trước khi xuất bản rạp thuộc thành phố đó." padded={false}>
        <DataTable
          rows={rows}
          loading={cities.loading}
          rowKey={(row) => row.id}
          caption="Danh sách thành phố"
          empty={<div className="p-8 text-center text-sm text-[#6b7080]">Chưa có thành phố nào.</div>}
          columns={[
            { key: 'name', header: 'Thành phố', render: (row) => <><p className="font-bold text-[#1f2433]">{row.name}</p><Mono>{row.slug}</Mono></> },
            { key: 'tz', header: 'Múi giờ', render: (row) => <span className="text-xs">{row.timezone} · {row.countryCode}</span> },
            { key: 'venues', header: 'Số rạp', align: 'right', render: (row) => row.venueCount },
            { key: 'status', header: 'Trạng thái', render: (row) => <CinemaStatusBadge status={row.status} /> },
            { key: 'updated', header: 'Cập nhật', render: (row) => <span className="text-xs">{formatDateTimeVi(row.updatedAt)}</span> },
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
                    onCommand={(action) => commandAdminCinemaCity(row.id, { action, expectedUpdatedAt: row.updatedAt })}
                    onDelete={() => deleteAdminCinemaCity(row.id, row.updatedAt)}
                    onDone={refresh}
                    extra={
                      canManage && row.status !== 'archived' && row.status !== 'in_review' ? (
                        <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setEditing(row)}>
                          Sửa
                        </button>
                      ) : null
                    }
                  />
                </div>
              ),
            },
          ]}
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(cities.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(cities.data?.page.nextCursor)}
          summary={`${rows.length} thành phố trên trang này`}
        />
      </Panel>
      {editing && (
        <CityDrawer
          city={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}
    </>
  )
}

function CityDrawer({
  city,
  onClose,
  onSaved,
}: {
  city: AdminCinemaCity | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(city?.name ?? '')
  const [slug, setSlug] = useState(city?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(city))
  const [timezone, setTimezone] = useState(city?.timezone ?? 'Asia/Ho_Chi_Minh')
  const [countryCode, setCountryCode] = useState(city?.countryCode ?? 'VN')
  const mutation = useAdminMutation()
  const locked = city?.status === 'published'

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { name: name.trim(), slug, timezone: timezone.trim(), countryCode: countryCode.toUpperCase() }
    const result = await mutation.run(() =>
      city ? updateAdminCinemaCity(city.id, input, city.updatedAt) : createAdminCinemaCity(input),
    )
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      title={city ? 'Sửa thành phố' : 'Thêm thành phố'}
      description="Thành phố mới được tạo ở trạng thái nháp."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="city-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="city-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        {locked && <Notice tone="info">Thành phố đã xuất bản: chỉ có thể đổi tên hiển thị.</Notice>}
        <ErrorNotice error={mutation.error} />
        <FormGrid>
          <Field label="Tên thành phố" required>
            <input
              className={inputClass}
              required
              maxLength={120}
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (!slugTouched) setSlug(slugify(event.target.value))
              }}
            />
          </Field>
          <Field label="Slug" hint="Chữ thường, số và dấu gạch ngang" required>
            <input
              className={inputClass}
              required
              disabled={locked}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true)
                setSlug(event.target.value)
              }}
            />
          </Field>
          <Field label="Múi giờ" required>
            <input className={inputClass} list="cinema-timezones" required disabled={locked} value={timezone} onChange={(event) => setTimezone(event.target.value)} />
            <datalist id="cinema-timezones">
              {timezones.map((zone) => <option key={zone} value={zone} />)}
            </datalist>
          </Field>
          <Field label="Mã quốc gia" hint="2 chữ cái, ví dụ VN" required>
            <input className={inputClass} required disabled={locked} maxLength={2} pattern="[A-Za-z]{2}" value={countryCode} onChange={(event) => setCountryCode(event.target.value)} />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}
