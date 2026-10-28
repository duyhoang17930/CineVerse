import { combos, money } from './model'
import { QuantityStepper } from '../../components/CinemaControls'
export function Concessions({
  quantities,
  onChange,
}: {
  quantities: Record<string, number>
  onChange: (id: string, quantity: number) => void
}) {
  return (
    <section className="bg-white p-4">
      <h1 className="mb-6 text-lg">Chọn Combo / Sản phẩm</h1>
      <div className="space-y-3">
        {combos.map((c, i) => (
          <article
            key={c.id}
            className={
              'rounded-2xl border bg-white p-3 shadow-sm ' +
              (i === 0 ? 'border-brand shadow-orange-100' : 'border-line')
            }
          >
            {i === 0 && (
              <div className="mb-3 flex gap-2 text-[10px]">
                <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-1 text-orange-600">
                  ★ Gợi ý cho bạn
                </span>
                <span className="rounded-full border border-green-200 bg-green-50 px-2 py-1 text-green-700">
                  Phù hợp 1 vé
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
              <img
                src={c.image}
                alt={c.name}
                className="size-24 shrink-0 rounded-xl bg-orange-50 object-contain sm:size-[120px]"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold">{c.name}</h2>
                <p className="my-2 text-sm leading-5 text-slate-600">{c.description}</p>
                <p className="text-sm">
                  Giá: <strong className="text-lg">{money(c.price)}</strong>
                </p>
              </div>
              <QuantityStepper
                name={c.name}
                value={quantities[c.id] || 0}
                onChange={(value) => onChange(c.id, value)}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
