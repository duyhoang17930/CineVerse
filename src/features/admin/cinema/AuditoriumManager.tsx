import { useMemo, useState, type FormEvent } from 'react'
import {
  commandAdminCinemaAuditorium,
  commandAdminCinemaLayout,
  createAdminCinemaAuditorium,
  createAdminCinemaLayout,
  deleteAdminCinemaAuditorium,
  deleteAdminCinemaLayout,
  readAdminCinemaLayout,
  updateAdminCinemaAuditorium,
  updateAdminCinemaLayout,
  type AdminCinemaAuditorium,
  type AdminCinemaVenueManage,
} from '../../../api/admin-cinema'
import {
  Drawer,
  EmptyState,
  ErrorNotice,
  Field,
  FormGrid,
  Mono,
  Notice,
  Panel,
  inputClass,
  useAdminMutation,
  useAdminResource,
} from '../ui'
import {
  LayoutSpecFields,
  SeatLayoutPreview,
  defaultLayoutSpec,
  inferLayoutSpec,
  previewSeatLayout,
  toLayoutSpec,
  type LayoutSpecForm,
} from './SeatLayout'
import { CinemaStatusBadge, WorkflowActions, formatDateTimeVi } from './shared'

type LayoutVersion = AdminCinemaAuditorium['layouts'][number]

export function AuditoriumManager({
  venue,
  canManage,
  onChanged,
}: {
  venue: AdminCinemaVenueManage
  canManage: boolean
  onChanged: () => void
}) {
  const [editing, setEditing] = useState<AdminCinemaAuditorium | 'new' | null>(null)
  const [layoutTarget, setLayoutTarget] = useState<{
    auditorium: AdminCinemaAuditorium
    layout: LayoutVersion | null
    readOnly?: boolean
  } | null>(null)
  const archived = venue.status === 'archived'

  return (
    <Panel
      title="Phòng chiếu và sơ đồ ghế"
      description="Mỗi sơ đồ ghế là một phiên bản. Phiên bản đã xuất bản không thể sửa; hãy tạo phiên bản mới."
      actions={
        canManage && !archived ? (
          <button type="button" className="admin-button admin-button-primary admin-button-sm" onClick={() => setEditing('new')}>
            + Thêm phòng chiếu
          </button>
        ) : null
      }
    >
      {venue.auditoriums.length === 0 ? (
        <EmptyState title="Chưa có phòng chiếu" body="Thêm phòng chiếu rồi tạo sơ đồ ghế để có thể lên lịch suất chiếu." />
      ) : (
        <div className="space-y-4">
          {venue.auditoriums.map((auditorium) => (
            <article key={auditorium.id} className="rounded-xl border border-[#e3e7ef] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#1f2433]">{auditorium.name}</h3>
                  <Mono>{auditorium.code}</Mono>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <CinemaStatusBadge status={auditorium.status} />
                  <WorkflowActions
                    status={auditorium.status}
                    publishedAt={auditorium.publishedAt}
                    canManage={canManage}
                    onCommand={(action) =>
                      commandAdminCinemaAuditorium(auditorium.id, { action, expectedUpdatedAt: auditorium.updatedAt })
                    }
                    onDelete={() => deleteAdminCinemaAuditorium(auditorium.id, auditorium.updatedAt)}
                    onDone={onChanged}
                    extra={
                      canManage && (auditorium.status === 'draft' || auditorium.status === 'changes_requested' || auditorium.status === 'published') ? (
                        <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setEditing(auditorium)}>
                          Sửa
                        </button>
                      ) : null
                    }
                  />
                </div>
              </div>
              <div className="mt-3 divide-y divide-[#eef1f6] border-t border-[#eef1f6]">
                {auditorium.layouts.length === 0 && (
                  <p className="py-3 text-xs text-[#8a90a0]">Chưa có sơ đồ ghế.</p>
                )}
                {auditorium.layouts.map((layout) => (
                  <div key={layout.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#1f2433]">Phiên bản {layout.version}</span>
                      <span className="text-[#6b7080]">· {layout.seatCount} ghế · {layout.sessionCount} suất chiếu</span>
                      <CinemaStatusBadge status={layout.status} />
                    </div>
                    <WorkflowActions
                      status={layout.status}
                      publishedAt={layout.publishedAt}
                      canManage={canManage}
                      onCommand={(action) => commandAdminCinemaLayout(layout.id, { action, expectedUpdatedAt: layout.updatedAt })}
                      onDelete={layout.sessionCount === 0 ? () => deleteAdminCinemaLayout(layout.id, layout.updatedAt) : undefined}
                      onDone={onChanged}
                      extra={
                        <>
                          <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setLayoutTarget({ auditorium, layout, readOnly: true })}>
                            Xem
                          </button>
                          {canManage && (layout.status === 'draft' || layout.status === 'changes_requested') && (
                            <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setLayoutTarget({ auditorium, layout })}>
                              Sửa sơ đồ
                            </button>
                          )}
                        </>
                      }
                    />
                  </div>
                ))}
              </div>
              {canManage && auditorium.status !== 'archived' && (
                <button type="button" className="admin-button admin-button-blue admin-button-sm mt-3" onClick={() => setLayoutTarget({ auditorium, layout: null })}>
                  + Tạo phiên bản sơ đồ mới
                </button>
              )}
            </article>
          ))}
        </div>
      )}
      {editing && (
        <AuditoriumDrawer
          venueId={venue.id}
          auditorium={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChanged()
          }}
        />
      )}
      {layoutTarget && (
        <LayoutDrawer
          auditorium={layoutTarget.auditorium}
          layout={layoutTarget.layout}
          readOnly={Boolean(layoutTarget.readOnly)}
          onClose={() => setLayoutTarget(null)}
          onSaved={() => {
            setLayoutTarget(null)
            onChanged()
          }}
        />
      )}
    </Panel>
  )
}

function AuditoriumDrawer({
  venueId,
  auditorium,
  onClose,
  onSaved,
}: {
  venueId: string
  auditorium: AdminCinemaAuditorium | null
  onClose: () => void
  onSaved: () => void
}) {
  const [code, setCode] = useState(auditorium?.code ?? '')
  const [name, setName] = useState(auditorium?.name ?? '')
  const mutation = useAdminMutation()
  const published = auditorium?.status === 'published'

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { code: code.trim(), name: name.trim() }
    const result = await mutation.run(() =>
      auditorium
        ? updateAdminCinemaAuditorium(auditorium.id, input, auditorium.updatedAt)
        : createAdminCinemaAuditorium(venueId, input),
    )
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      title={auditorium ? 'Sửa phòng chiếu' : 'Thêm phòng chiếu'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="auditorium-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="auditorium-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        {published && <Notice tone="info">Phòng chiếu đã xuất bản: chỉ có thể đổi tên hiển thị.</Notice>}
        <ErrorNotice error={mutation.error} />
        <FormGrid>
          <Field label="Mã phòng" hint="Ví dụ: P01, IMAX" required>
            <input className={inputClass} required disabled={published} maxLength={50} pattern="[A-Za-z0-9 ._\-]+" value={code} onChange={(event) => setCode(event.target.value)} />
          </Field>
          <Field label="Tên phòng" required>
            <input className={inputClass} required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}

function LayoutDrawer({
  auditorium,
  layout,
  readOnly,
  onClose,
  onSaved,
}: {
  auditorium: AdminCinemaAuditorium
  layout: LayoutVersion | null
  readOnly: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const detail = useAdminResource(
    () => (layout ? readAdminCinemaLayout(layout.id) : Promise.resolve(null)),
    [layout?.id],
    'Không tải được sơ đồ ghế.',
  )
  const latest = auditorium.layouts[0]
  const [spec, setSpec] = useState<LayoutSpecForm | null>(layout ? null : defaultLayoutSpec)
  const mutation = useAdminMutation()
  const effectiveSpec = spec ?? (detail.data ? inferLayoutSpec(detail.data.data.layout.groups) : null)
  const preview = useMemo(
    () => (readOnly && detail.data ? { groups: detail.data.data.layout.groups, seatCount: detail.data.data.seatCount } : effectiveSpec ? previewSeatLayout(effectiveSpec) : null),
    [readOnly, detail.data, effectiveSpec],
  )

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!effectiveSpec) return
    const payload = toLayoutSpec(effectiveSpec)
    const result = await mutation.run(() =>
      layout && detail.data
        ? updateAdminCinemaLayout(layout.id, payload, detail.data.data.updatedAt)
        : createAdminCinemaLayout(auditorium.id, payload),
    )
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      width="max-w-3xl"
      title={
        readOnly
          ? `Sơ đồ ghế phiên bản ${layout?.version ?? ''}`
          : layout
            ? `Sửa sơ đồ ghế phiên bản ${layout.version}`
            : `Tạo sơ đồ ghế mới cho ${auditorium.name}`
      }
      description={
        layout
          ? `Tạo lúc ${formatDateTimeVi(layout.createdAt)}`
          : `Phiên bản mới sẽ là v${(latest?.version ?? 0) + 1} ở trạng thái nháp.`
      }
      onClose={onClose}
      footer={
        readOnly ? (
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Đóng</button>
        ) : (
          <>
            <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" form="layout-form" className="admin-button admin-button-primary" disabled={mutation.pending || !effectiveSpec}>
              {mutation.pending ? 'Đang lưu…' : 'Lưu sơ đồ'}
            </button>
          </>
        )
      }
    >
      <div className="space-y-5">
        <ErrorNotice error={mutation.error ?? (detail.error || null)} />
        {!readOnly && effectiveSpec && (
          <form id="layout-form" onSubmit={(event) => void submit(event)}>
            <LayoutSpecFields
              key={layout?.id ?? 'new'}
              value={effectiveSpec}
              onChange={setSpec}
            />
          </form>
        )}
        {preview ? (
          <div className="rounded-xl border border-[#e3e7ef] bg-[#fafbfd] p-4">
            <p className="mb-3 text-sm font-extrabold text-[#1f2433]">
              Xem trước · <span className="text-[#034ea2]">{preview.seatCount} ghế</span>
            </p>
            <SeatLayoutPreview groups={preview.groups} />
          </div>
        ) : (
          <p className="text-xs text-[#6b7080]">Đang tải sơ đồ…</p>
        )}
      </div>
    </Drawer>
  )
}
