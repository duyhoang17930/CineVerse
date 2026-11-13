import type { AdminCinemaLayoutSpec } from '../../../api/admin-cinema'
import { Field, FormGrid, inputClass } from '../ui'

export interface PreviewGroup {
  id: string
  row: string
  column: number
  places: string[]
  type: 'single' | 'vip' | 'couple' | 'triple'
  status: 'active' | 'blocked'
}

export interface LayoutSpecForm {
  rows: number
  seatsPerRow: number
  aisleAfter: number[]
  vipRows: string[]
  coupleRows: string[]
  blockedSeats: string[]
}

export const defaultLayoutSpec: LayoutSpecForm = {
  rows: 10,
  seatsPerRow: 14,
  aisleAfter: [4, 10],
  vipRows: ['F', 'G'],
  coupleRows: ['J'],
  blockedSeats: [],
}

const rowName = (index: number) => String.fromCharCode(65 + index)

/**
 * Browser-side preview of the server generator (contracts `generateCinemaSeatLayout`). The
 * Cinema service rebuilds and validates the layout itself; this only renders a preview.
 */
export function previewSeatLayout(spec: LayoutSpecForm): { groups: PreviewGroup[]; seatCount: number } {
  const aisles = new Set(spec.aisleAfter)
  const vip = new Set(spec.vipRows)
  const couple = new Set(spec.coupleRows)
  const blocked = new Set(spec.blockedSeats)
  const groups: PreviewGroup[] = []
  let seatCount = 0
  for (let rowIndex = 0; rowIndex < spec.rows; rowIndex += 1) {
    const row = rowName(rowIndex)
    let column = 0
    let seat = 1
    while (seat <= spec.seatsPerRow) {
      column += 1
      const pair = couple.has(row) && seat + 1 <= spec.seatsPerRow && !aisles.has(seat)
      const places = pair ? [`${row}${seat}`, `${row}${seat + 1}`] : [`${row}${seat}`]
      groups.push({
        id: `${row}-${column}`,
        row,
        column,
        places,
        type: pair ? 'couple' : vip.has(row) ? 'vip' : 'single',
        status: places.some((place) => blocked.has(place)) ? 'blocked' : 'active',
      })
      seatCount += places.length
      const last = seat + places.length - 1
      if (aisles.has(last)) column += 1
      seat = last + 1
    }
  }
  return { groups, seatCount }
}

export function inferLayoutSpec(groups: PreviewGroup[]): LayoutSpecForm {
  const rows = [...new Set(groups.map((group) => group.row))]
  const seatsPerRow = Math.max(
    1,
    ...rows.map((row) =>
      groups.filter((group) => group.row === row).reduce((total, group) => total + group.places.length, 0),
    ),
  )
  const first = groups.filter((group) => group.row === rows[0]).sort((a, b) => a.column - b.column)
  const aisleAfter: number[] = []
  let seat = 0
  first.forEach((group, index) => {
    seat += group.places.length
    const next = first[index + 1]
    if (next && next.column > group.column + 1) aisleAfter.push(seat)
  })
  return {
    rows: Math.min(26, Math.max(1, rows.length)),
    seatsPerRow: Math.min(60, seatsPerRow),
    aisleAfter: aisleAfter.slice(0, 6),
    vipRows: rows.filter((row) => groups.some((group) => group.row === row && group.type === 'vip')),
    coupleRows: rows.filter((row) => groups.some((group) => group.row === row && group.type === 'couple')),
    blockedSeats: groups.filter((group) => group.status === 'blocked').flatMap((group) => group.places),
  }
}

export function toLayoutSpec(form: LayoutSpecForm): AdminCinemaLayoutSpec {
  const rowLabels = new Set(Array.from({ length: form.rows }, (_, index) => rowName(index)))
  return {
    rows: form.rows,
    seatsPerRow: form.seatsPerRow,
    aisleAfter: [...new Set(form.aisleAfter)].filter((n) => n >= 1 && n < form.seatsPerRow).slice(0, 6),
    vipRows: form.vipRows.filter((row) => rowLabels.has(row)),
    coupleRows: form.coupleRows.filter((row) => rowLabels.has(row)),
    blockedSeats: form.blockedSeats.filter((seat) => /^[A-Z]{1,2}\d{1,3}$/.test(seat)).slice(0, 500),
  }
}

const parseList = (value: string) =>
  value
    .split(/[\s,;]+/)
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean)

export function LayoutSpecFields({
  value,
  onChange,
}: {
  value: LayoutSpecForm
  onChange: (value: LayoutSpecForm) => void
}) {
  const clamp = (number: number, min: number, max: number) =>
    Number.isFinite(number) ? Math.min(max, Math.max(min, Math.trunc(number))) : min
  return (
    <FormGrid>
      <Field label="Số hàng ghế" hint="Tối đa 26 hàng (A–Z)" required>
        <input
          type="number"
          className={inputClass}
          min={1}
          max={26}
          value={value.rows}
          onChange={(event) => onChange({ ...value, rows: clamp(Number(event.target.value), 1, 26) })}
        />
      </Field>
      <Field label="Số ghế mỗi hàng" hint="Tối đa 60 ghế" required>
        <input
          type="number"
          className={inputClass}
          min={1}
          max={60}
          value={value.seatsPerRow}
          onChange={(event) =>
            onChange({ ...value, seatsPerRow: clamp(Number(event.target.value), 1, 60) })
          }
        />
      </Field>
      <Field label="Lối đi sau ghế số" hint="Ví dụ: 4, 10 (tối đa 6 lối đi)">
        <input
          className={inputClass}
          defaultValue={value.aisleAfter.join(', ')}
          onBlur={(event) =>
            onChange({
              ...value,
              aisleAfter: parseList(event.target.value)
                .map(Number)
                .filter((number) => Number.isInteger(number) && number > 0),
            })
          }
        />
      </Field>
      <Field label="Hàng ghế VIP" hint="Ví dụ: F, G">
        <input
          className={inputClass}
          defaultValue={value.vipRows.join(', ')}
          onBlur={(event) => onChange({ ...value, vipRows: parseList(event.target.value) })}
        />
      </Field>
      <Field label="Hàng ghế đôi" hint="Ghế liền kề được ghép thành ghế đôi">
        <input
          className={inputClass}
          defaultValue={value.coupleRows.join(', ')}
          onBlur={(event) => onChange({ ...value, coupleRows: parseList(event.target.value) })}
        />
      </Field>
      <Field label="Ghế khóa" hint="Ví dụ: A1, A2 (ghế hỏng hoặc không bán)">
        <input
          className={inputClass}
          defaultValue={value.blockedSeats.join(', ')}
          onBlur={(event) => onChange({ ...value, blockedSeats: parseList(event.target.value) })}
        />
      </Field>
    </FormGrid>
  )
}

const seatColors: Record<PreviewGroup['type'], string> = {
  single: '#034ea2',
  vip: '#f58020',
  couple: '#d63384',
  triple: '#1baf7a',
}

export function SeatLayoutPreview({ groups }: { groups: PreviewGroup[] }) {
  const rows = [...new Set(groups.map((group) => group.row))]
  const maxColumn = Math.max(1, ...groups.map((group) => group.column))
  const counts = { single: 0, vip: 0, couple: 0, blocked: 0 }
  for (const group of groups) {
    if (group.status === 'blocked') counts.blocked += group.places.length
    if (group.type === 'vip') counts.vip += 1
    else if (group.type === 'couple') counts.couple += 1
    else counts.single += 1
  }
  return (
    <div>
      <div className="mx-auto mb-3 h-1.5 w-2/3 rounded-full bg-[#cfd6e3]" aria-hidden="true" />
      <p className="mb-3 text-center text-[10px] font-bold uppercase tracking-widest text-[#8a90a0]">Màn hình</p>
      <div className="overflow-x-auto pb-2">
        <div className="mx-auto w-max space-y-1">
          {rows.map((row) => {
            const rowGroups = groups.filter((group) => group.row === row)
            return (
              <div key={row} className="flex items-center gap-1">
                <span className="w-5 text-right text-[10px] font-bold text-[#6b7080]">{row}</span>
                <div
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${maxColumn}, 14px)` }}
                >
                  {rowGroups.map((group) => (
                    <span
                      key={group.id}
                      title={`${group.places.join(' + ')}${group.status === 'blocked' ? ' (khóa)' : ''}`}
                      className="h-3.5 rounded-[3px]"
                      style={{
                        gridColumn: `${group.column}`,
                        background: group.status === 'blocked' ? '#cfd6e3' : seatColors[group.type],
                        opacity: group.status === 'blocked' ? 0.7 : 1,
                      }}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-[#6b7080]">
        <li><Swatch color={seatColors.single} /> Thường: {counts.single}</li>
        <li><Swatch color={seatColors.vip} /> VIP: {counts.vip}</li>
        <li><Swatch color={seatColors.couple} /> Ghế đôi: {counts.couple}</li>
        <li><Swatch color="#cfd6e3" /> Ghế khóa: {counts.blocked}</li>
      </ul>
    </div>
  )
}

function Swatch({ color }: { color: string }) {
  return <span aria-hidden="true" className="mr-1 inline-block size-2.5 rounded-sm align-middle" style={{ background: color }} />
}
