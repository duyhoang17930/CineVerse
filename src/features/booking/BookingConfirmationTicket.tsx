import { Dialog } from '../../components/Dialog'
import { Link } from '../../components'
import { AgeBadge } from '../../components/CinemaControls'
import {
  bookingMovies,
  bookingCinemas,
  combos,
  selectedSession,
  totals,
  type BookingDraft,
} from './model'
export function BookingConfirmationTicket({
  draft,
  terms,
  onTerms,
  onClose,
  onPay,
}: {
  draft: BookingDraft
  terms: boolean
  onTerms: (value: boolean) => void
  onClose: () => void
  onPay: () => void
}) {
  const movie = bookingMovies.find((m) => m.slug === draft.movie)
  const cinema = bookingCinemas.find((c) => c.slug === draft.cinema)
  return (
    <Dialog title="THÔNG TIN ĐẶT VÉ" onClose={onClose} className="ticket-dialog">
      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-[38px_1fr] gap-3">
          <span className="pt-4 text-muted">Phim</span>
          <div className="border border-line p-4">
            <strong className="text-[#034ea2]">{movie?.title}</strong>
            <p className="mt-2">
              2D Phụ Đề　
              <AgeBadge age="T16" />
            </p>
          </div>
        </div>
        <div className="grid grid-cols-[38px_1fr] gap-3">
          <span className="pt-4 text-muted">Rạp</span>
          <div className="border border-line p-4">
            <strong className="text-[#034ea2]">{cinema?.name}</strong>
            <p className="mt-2">
              {draft.time} - Thứ Ba, {draft.day}
            </p>
          </div>
        </div>
        <div className="ml-[50px] border border-line p-4 text-muted">
          <p>{selectedSession(draft)?.auditoriumId || 'Phòng chiếu đang cập nhật'}</p>
          <p className="mt-1">
            Ve 2D Sau 22h <strong>{draft.seats.join(', ')}</strong>
          </p>
          {combos
            .filter((c) => draft.quantities[c.id])
            .map((c) => (
              <p key={c.id} className="mt-1">
                {draft.quantities[c.id]}x {c.id === 'combo-1-big' ? 'iCombo 1 Big STD' : c.name}
              </p>
            ))}
        </div>
        <div className="grid grid-cols-[38px_1fr] items-center gap-3">
          <span>Tổng</span>
          <strong className="bg-[#034ea2] px-4 py-3 text-base text-white">
            {totals(draft).total.toLocaleString('vi-VN')} VNĐ
          </strong>
        </div>
      </div>
      <div className="ticket-tear my-5 border-t-2 border-dashed border-[#ccc]" />
      <div className="pb-6">
        <label className="flex items-center gap-4 text-sm italic leading-6 text-muted">
          <span>
            Tôi xác nhận các thông tin đặt vé đã chính xác. Đồng ý với các{' '}
            <Link to="/legal/terms" className="text-brand">
              Điều khoản &amp; điều kiện
            </Link>{' '}
            và{' '}
            <Link to="/legal/privacy" className="text-brand">
              Chính sách bảo mật &amp; Chia sẻ thông tin
            </Link>{' '}
            của CineVerse Cinema.
          </span>
          <input
            aria-label="Xác nhận thông tin và đồng ý điều khoản"
            type="checkbox"
            checked={terms}
            onChange={(e) => onTerms(e.target.checked)}
            className="accent-orange-500"
          />
        </label>
        <button
          aria-label="Xác nhận thanh toán"
          disabled={!terms}
          onClick={onPay}
          className="mx-auto mt-4 block rounded bg-brand px-10 py-3 font-semibold text-white disabled:opacity-40"
        >
          Thanh Toán
        </button>
      </div>
    </Dialog>
  )
}
