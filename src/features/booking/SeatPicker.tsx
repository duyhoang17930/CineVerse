import { seatPrice, money } from './model'
const rows = ['K', 'J', 'I', 'H', 'G', 'F', 'E', 'D', 'C', 'B', 'A']
const unavailable = new Set(['J5', 'J6', 'I9', 'I10', 'G4', 'G5', 'E8', 'E9', 'C3'])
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
      <h1 className="section-title">Chọn ghế</h1>
      <div className="my-5 flex flex-wrap items-center gap-3">
        <span className="text-sm">Đổi suất chiếu</span>
        {['22:00', '22:30', '23:00', '23:30'].map((value) => (
          <button
            key={value}
            onClick={() => onTime(value)}
            aria-pressed={value === time}
            className={
              'rounded border px-4 py-2 text-sm ' +
              (value === time ? 'border-brand bg-brand text-white' : 'border-line')
            }
          >
            {value}
          </button>
        ))}
      </div>
      <p className="my-4 text-sm text-muted">
        Chọn tối đa 8 ghế. Giá hiển thị theo từng ghế và suất chiếu.
      </p>
      <div className="overflow-x-auto pb-5">
        <div className="min-w-[550px] px-2">
          <div className="space-y-2">
            {rows.map((row) => (
              <div key={row} className="grid grid-cols-[24px_repeat(17,minmax(0,1fr))] gap-1.5">
                <span className="grid place-items-center text-xs">{row}</span>
                {Array.from({ length: row === 'K' ? 17 : 16 }, (_, i) => {
                  const number = (row === 'K' ? 17 : 16) - i
                  const seat = row + number
                  const selected = seats.includes(seat)
                  const sold = unavailable.has(seat)
                  const type = /[EFG]/.test(row) ? 'VIP' : row === 'A' ? 'Ghế đôi' : 'Thường'
                  return (
                    <button
                      key={seat}
                      disabled={sold}
                      aria-label={
                        seat +
                        ' · ' +
                        type +
                        ' · ' +
                        money(seatPrice(seat, time)) +
                        (sold ? ' · Đã bán' : '')
                      }
                      aria-pressed={selected}
                      title={seat + ' · ' + money(seatPrice(seat, time))}
                      onClick={() => onToggle(seat)}
                      className={
                        'h-8 rounded-t-lg border text-[10px] ' +
                        (sold
                          ? 'border-gray-300 bg-gray-300 text-gray-400'
                          : selected
                            ? 'border-brand bg-brand text-white'
                            : type === 'VIP'
                              ? 'border-amber-500 text-amber-700'
                              : type === 'Ghế đôi'
                                ? 'border-pink-400 bg-pink-50 text-pink-700'
                                : 'border-blue-300 text-blue-700')
                      }
                    >
                      {number}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="mx-auto mb-5 mt-10 w-4/5 border-t-4 border-orange-300 pt-3 text-center text-xs tracking-[.3em] text-muted">
            MÀN HÌNH
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-5 text-xs">
        {[
          ['bg-gray-300', 'Đã bán'],
          ['bg-brand', 'Đang chọn'],
          ['border border-blue-300', 'Thường'],
          ['border border-amber-500', 'VIP'],
          ['border border-pink-400 bg-pink-50', 'Ghế đôi'],
          ['border border-purple-400 bg-purple-50', 'Ghế ba'],
        ].map(([style, label]) => (
          <span key={label} className="flex items-center gap-2">
            <span className={'size-4 rounded ' + style} />
            {label}
          </span>
        ))}
      </div>
    </section>
  )
}
