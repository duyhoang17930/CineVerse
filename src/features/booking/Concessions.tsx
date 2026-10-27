import { combos, money } from './model'
export function Concessions({
  quantities,
  onChange,
}: {
  quantities: Record<string, number>
  onChange: (id: string, quantity: number) => void
}) {
  return (
    <section>
      <h1 className="section-title">Chọn thức ăn</h1>
      <p className="my-4 text-sm text-muted">Bạn có thể bỏ qua bước này.</p>
      <div className="space-y-5">
        {combos.map((c) => (
          <article key={c.id} className="flex items-center gap-4 border-b border-line pb-5">
            <img src={c.image} alt={c.name} className="size-20 object-contain sm:size-28" />
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">{c.name}</h2>
              <p className="my-2 text-xs text-muted">{c.description}</p>
              <p className="font-bold">{money(c.price)}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                aria-label={'Giảm ' + c.name}
                disabled={!quantities[c.id]}
                onClick={() => onChange(c.id, Math.max(0, (quantities[c.id] || 0) - 1))}
                className="size-8 rounded border disabled:opacity-30"
              >
                −
              </button>
              <span className="w-4 text-center">{quantities[c.id] || 0}</span>
              <button
                aria-label={'Tăng ' + c.name}
                disabled={quantities[c.id] >= 10}
                onClick={() => onChange(c.id, Math.min(10, (quantities[c.id] || 0) + 1))}
                className="size-8 rounded border disabled:opacity-30"
              >
                +
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
