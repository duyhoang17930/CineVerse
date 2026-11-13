import type { AdminCatalogVersionSummary } from '../../api/admin'
import { statusLabel } from './ui'

export interface CatalogVersionDiffField {
  label: string
  previous: string
  current: string
}

export function CatalogVersionHistory({
  entityType,
  currentId,
  versions,
  onCompare,
}: {
  entityType: 'movie' | 'content'
  currentId: string
  versions: AdminCatalogVersionSummary[]
  onCompare: (id: string) => void
}) {
  const route = entityType === 'movie' ? 'movies' : 'content'
  return (
    <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-extrabold">Lịch sử phiên bản</h2>
      <p className="mt-1 text-xs leading-5 text-[#6b7080]">
        Bản ghi đã xuất bản không thể thay đổi. Hãy so sánh một phiên bản khác với phiên bản đang mở.
      </p>
      <ol className="mt-3 space-y-2">
        {versions.map((version) => {
          const current = version.id === currentId
          return (
            <li
              key={version.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f8f8f9] px-3 py-2.5"
            >
              <div>
                <a
                  href={`/admin/catalog/${route}/${encodeURIComponent(version.id)}`}
                  className="text-xs font-extrabold text-[#034ea2] hover:underline"
                >
                  Phiên bản {version.version}
                  {current ? ' · hiện tại' : ''}
                </a>
                <p className="mt-1 text-[10px] text-[#6b7080]">
                  Cập nhật {new Date(version.updatedAt).toLocaleString('vi-VN')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#f0f0f2] px-2 py-1 text-[9px] font-extrabold uppercase tracking-wide text-[#5b5b65]">
                  {statusLabel(version.status)}
                </span>
                {!current && (
                  <button
                    className="text-[10px] font-extrabold text-[#034ea2] hover:underline"
                    type="button"
                    onClick={() => onCompare(version.id)}
                  >
                    So sánh
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {!versions.length && <p className="mt-3 text-xs text-[#6b7080]">Không tìm thấy phiên bản nào.</p>}
    </section>
  )
}

export function CatalogVersionDiff({
  currentVersion,
  previousVersion,
  fields,
  onClose,
}: {
  currentVersion: number
  previousVersion: number
  fields: CatalogVersionDiffField[]
  onClose: () => void
}) {
  const changed = fields.filter((field) => field.previous !== field.current)
  return (
    <section className="mt-5 rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold">So sánh phiên bản</h2>
          <p className="mt-1 text-xs text-[#6b7080]">
            Phiên bản hiện tại {currentVersion} so với phiên bản {previousVersion}.
          </p>
        </div>
        <button className="admin-button admin-button-secondary" type="button" onClick={onClose}>
          Đóng so sánh
        </button>
      </div>
      {changed.length ? (
        <div className="mt-4 divide-y divide-[#ededf0]">
          {changed.map((field) => (
            <div key={field.label} className="grid gap-3 py-3 md:grid-cols-[150px_1fr_1fr]">
              <h3 className="text-xs font-extrabold">{field.label}</h3>
              <div className="min-w-0 rounded-lg bg-red-50 p-3 text-xs leading-5 text-[#713b38]">
                <p className="mb-1 text-[9px] font-black uppercase tracking-wide">
                  Phiên bản {previousVersion}
                </p>
                <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words font-sans">
                  {field.previous || 'Trống'}
                </pre>
              </div>
              <div className="min-w-0 rounded-lg bg-green-50 p-3 text-xs leading-5 text-[#315b40]">
                <p className="mb-1 text-[9px] font-black uppercase tracking-wide">
                  Phiên bản {currentVersion}
                </p>
                <pre className="max-h-52 overflow-auto whitespace-pre-wrap break-words font-sans">
                  {field.current || 'Trống'}
                </pre>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#6b7080]">
          Các trường của bản ghi giống hệt nhau ở hai phiên bản này.
        </p>
      )}
    </section>
  )
}
