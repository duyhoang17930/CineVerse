import { useEffect, useState } from 'react'
import { Button, Link } from '../components'
import { Dialog, reference } from './reference'
const categories = ['movie-verse', 'fan-wibu', 'inner-child', 'yolo', 'he-da-sac']
const labels = ['Movie-verse', 'Fan Wibu', 'Inner Child', '#Yolo', 'Hè Đa Sắc']
const all = categories.flatMap((_, i) => reference(14 + i).products)
const money = (n: number) => n.toLocaleString('vi-VN') + ' ₫'
export function CineTagPage({ category }: { category: string }) {
  const [sort, setSort] = useState('default')
  const [detail, setDetail] = useState<(typeof all)[number] | null>(null)
  const [open, setOpen] = useState(false)
  const [cart, setCart] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('cine-cart') || '{}')
    } catch {
      return {}
    }
  })
  useEffect(() => localStorage.setItem('cine-cart', JSON.stringify(cart)), [cart])
  const index = Math.max(0, categories.indexOf(category))
  let products = [...reference(14 + index).products]
  if (sort !== 'default')
    products.sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price))
  const items = Object.entries(cart)
    .map(([slug, quantity]) => ({ product: all.find((p) => p.slug === slug), quantity }))
    .filter((i) => i.product && i.quantity > 0)
  const change = (slug: string, delta: number) =>
    setCart((c) => ({ ...c, [slug]: Math.max(0, Math.min(20, (c[slug] || 0) + delta)) }))
  return (
    <div className="container-page py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">CineTag</h1>
        <Button onClick={() => setOpen(true)}>
          Giỏ hàng ({items.reduce((n, i) => n + i.quantity, 0)})
        </Button>
      </div>
      <nav className="my-8 flex flex-wrap gap-5">
        {categories.map((c, i) => (
          <Link
            key={c}
            to={'/cinetag/' + c}
            className={index === i ? 'font-bold text-brand' : 'text-muted'}
          >
            {labels[i]}
          </Link>
        ))}
      </nav>
      <div className="mb-6 flex items-center justify-between">
        <span>{products.length} sản phẩm</span>
        <select
          aria-label="Sắp xếp sản phẩm"
          className="ui-input !w-auto"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">Mặc định</option>
          <option value="low">Giá tăng dần</option>
          <option value="high">Giá giảm dần</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p) => (
          <article key={p.slug} className="rounded border border-line p-3">
            <button className="w-full text-left" onClick={() => setDetail(p)}>
              {p.image && (
                <img src={p.image} alt={p.title} className="aspect-square w-full object-contain" />
              )}
              <h2 className="my-3 min-h-12 font-bold">{p.title}</h2>
            </button>
            <p className="mb-4 text-brand">{money(p.price)}</p>
            <Button
              onClick={() => {
                change(p.slug, 1)
                setOpen(true)
              }}
            >
              Thêm vào giỏ
            </Button>
          </article>
        ))}
      </div>
      {detail && (
        <Dialog title={detail.title} onClose={() => setDetail(null)}>
          {detail.image && (
            <img src={detail.image} alt={detail.title} className="mx-auto max-h-80" />
          )}
          <p className="my-5 text-xl text-brand">{money(detail.price)}</p>
          <Button
            onClick={() => {
              change(detail.slug, 1)
              setDetail(null)
              setOpen(true)
            }}
          >
            Thêm vào giỏ hàng
          </Button>
        </Dialog>
      )}
      {open && (
        <Dialog title="Giỏ hàng" onClose={() => setOpen(false)}>
          {!items.length ? (
            <p>Giỏ hàng đang trống.</p>
          ) : (
            <>
              {items.map(({ product: p, quantity }) => (
                <div key={p!.slug} className="flex gap-3 border-b py-4">
                  {p!.image && <img src={p!.image} alt="" className="size-16 object-contain" />}
                  <div className="flex-1">
                    <h3 className="font-bold">{p!.title}</h3>
                    <p>{money(p!.price * quantity)}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        aria-label={'Giảm ' + p!.title}
                        onClick={() => change(p!.slug, -1)}
                        className="size-8 border"
                      >
                        −
                      </button>
                      <span>{quantity}</span>
                      <button
                        aria-label={'Tăng ' + p!.title}
                        onClick={() => change(p!.slug, 1)}
                        className="size-8 border"
                      >
                        +
                      </button>
                      <button
                        className="ml-auto text-sm text-red-600"
                        onClick={() => setCart((c) => ({ ...c, [p!.slug]: 0 }))}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <p className="my-5 text-right text-xl font-bold">
                Tổng: {money(items.reduce((n, i) => n + i.product!.price * i.quantity, 0))}
              </p>
              <p className="rounded bg-blue-50 p-3 text-sm">
                Giỏ hàng mẫu được lưu trên thiết bị. Chức năng đặt hàng sẽ kết nối dịch vụ thương
                mại sau.
              </p>
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
