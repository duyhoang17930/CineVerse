import { auditoriumRows, auditoriumSeats } from '../../fixtures/auditorium'
import { seatPrice, money } from './model'
export function SeatPicker({
  seats,
  time,
  onToggle,
  onTime,
}: {
  seats: string[]
  time: string
  onToggle: (seat: string) => void
  onTime: (time: string) => void
}) {
  return (
    <section>
      <h1 className="sr-only">Chọn ghế</h1>
      <div className="mb-8 flex flex-wrap items-center gap-4 rounded bg-white px-6 py-4">
        <span className="mr-12">Đổi suất chiếu</span>
        {['22:00', '22:30', '23:00', '23:30'].map((value) => (
          <button
            key={value}
            onClick={() => onTime(value)}
            aria-pressed={value === time}
            className={
              'rounded border px-4 py-2 text-sm ' +
              (value === time ? 'border-[#034ea2] bg-[#034ea2] text-white' : 'border-line')
            }
          >
            {value}
          </button>
        ))}
      </div>
      <div className="rounded bg-white px-2 py-5">
        <div className="overflow-x-auto pb-5" aria-label="Sơ đồ RAP 7">
          <div className="min-w-[640px] space-y-3">
            {auditoriumRows.map((row) => (
              <div key={row} className="flex items-center justify-between px-2 text-sm">
                <span className="w-5 text-muted">{row}</span>
                <div className="grid w-[470px] grid-cols-[repeat(17,20px)] gap-x-2">
                  {auditoriumSeats
                    .filter((s) => s.row === row)
                    .map((s) => (
                      <button
                        key={s.id}
                        style={{ gridColumn: s.column + 1 }}
                        disabled={s.sold}
                        aria-label={
                          s.id +
                          ' · Ghế đơn · ' +
                          money(seatPrice(s.id, time)) +
                          (s.sold ? ' · Đã bán' : '')
                        }
                        aria-pressed={seats.includes(s.id)}
                        onClick={() => onToggle(s.id)}
                        className={
                          'h-5 rounded-[3px] border text-[11px] ' +
                          (s.sold
                            ? 'border-[#ddd] bg-[#ddd] text-[#999]'
                            : seats.includes(s.id)
                              ? 'border-brand bg-brand text-white'
                              : 'border-[#ccc] bg-white text-[#333]')
                        }
                      >
                        {s.id.slice(1)}
                      </button>
                    ))}
                </div>
                <span className="w-5 text-right text-muted">{row}</span>
              </div>
            ))}
            <div className="mx-auto mb-4 mt-8 w-3/4 bg-gradient-to-r from-white via-orange-50 to-white pb-3 text-center text-[10px] text-slate-400">
              MÀN HÌNH
              <div className="mt-4 h-1 rounded bg-gradient-to-r from-orange-200 via-orange-500 to-orange-200" />
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-5 text-xs">
          <div className="flex gap-3">
            <span className="flex items-center gap-2">
              <i className="size-5 rounded bg-[#ccc]" />
              Ghế đã bán
            </span>
            <span className="flex items-center gap-2">
              <i className="size-5 rounded bg-brand" />
              Ghế đang chọn
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            {[
              ['w-5 border-yellow-400', 'Ghế VIP'],
              ['w-5 border-[#ccc]', 'Ghế đơn'],
              ['w-12 border-blue-600', 'Ghế đôi'],
              ['w-[76px] border-brand', 'Ghế ba'],
            ].map(([style, label]) => (
              <span key={label} className="flex items-center gap-2">
                <i className={'h-5 rounded border ' + style} />
                {label}
              </span>
            ))}
          </div>
        </div>
        <p className="sr-only">
          RAP 7 có ghế đơn. Chọn tối đa tám ghế. Ghế đôi, ghế ba và VIP không có trong phòng chiếu
          này.
        </p>
      </div>
    </section>
  )
}
