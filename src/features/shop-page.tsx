import { useEffect, useState } from 'react'
import { Button, Link } from '../components'
import { Dialog } from '../components/Dialog'
import { merchandise, merchandiseCategories, type Merchandise } from '../fixtures/merchandise'
import { readCart, saveCart, changeCart } from './merchandise/cart'
import { apiMode } from '../api/mode'
import { ApiCineTagPage } from './ApiCineTagPage'
const money = (n: number) => n.toLocaleString('vi-VN') + ' ₫'
const asset = (name: string) => '/assets/reference/' + name
export function CineTagPage({ category }: { category: string }) {
  return apiMode ? (
    <ApiCineTagPage category={category} />
  ) : (
    <FixtureCineTagPage category={category} />
  )
}

function FixtureCineTagPage({ category }: { category: string }) {
  const [detail, setDetail] = useState<Merchandise | null>(null)
  const [open, setOpen] = useState(false)
  const [buy, setBuy] = useState(false)
  const [cart, setCart] = useState(readCart)
  useEffect(() => saveCart(cart), [cart])
  const current = merchandiseCategories.find((c) => c.id === category)
  const products = merchandise.filter((p) => p.category === category)
  const items = merchandise.filter((p) => cart[p.id] > 0)
  const change = (id: string, delta: number) => setCart((c) => changeCart(c, id, delta))
  const add = (p: Merchandise, buyNow = false) => {
    change(p.id, 1)
    setBuy(buyNow)
    setDetail(null)
    setOpen(true)
  }
  return (
    <div className="container-page py-8">
      <nav aria-label="Fil d’Ariane" className="mb-10 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / CineTag# / {current?.label || 'Danh mục không có sẵn'}
      </nav>
      <div className="mb-8 flex flex-wrap items-center gap-8">
        <h1 className="section-title">CineTag#</h1>{' '}
        <nav aria-label="Danh mục CineTag" className="flex flex-wrap items-center gap-6 text-sm">
          {merchandiseCategories.map((c) => (
            <Link
              key={c.id}
              to={'/cinetag/' + c.id}
              aria-current={category === c.id ? 'page' : undefined}
              className={
                'border-b-2 py-2 ' +
                (category === c.id
                  ? 'border-blue-700 font-bold text-blue-700'
                  : 'border-transparent text-gray-500')
              }
            >
              {c.label}
            </Link>
          ))}
        </nav>
        <button
          className="ml-auto text-sm text-blue-700"
          onClick={() => {
            setBuy(false)
            setOpen(true)
          }}
        >
          Giỏ hàng ({items.reduce((n, p) => n + cart[p.id], 0)})
        </button>
      </div>
      {!current && <p>Danh mục này chưa có sản phẩm.</p>}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
        {products.map((p) => (
          <article
            key={p.id}
            data-testid="merchandise"
            className="rounded border border-gray-100 p-1 shadow-sm"
          >
            <button
              onClick={() => setDetail(p)}
              className="group relative block w-full"
              aria-label={'Xem chi tiết ' + p.title}
            >
              <img
                src={asset(p.image)}
                alt={p.title}
                className="aspect-square w-full rounded object-cover"
              />
              <span className="absolute inset-0 grid place-items-center rounded bg-black/40 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                Xem chi tiết
              </span>
            </button>
            <h2 className="mt-2 min-h-10 text-xs leading-5">{p.title}</h2>
            <p className="my-1 font-semibold text-brand">{money(p.price)}</p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => add(p, true)}
                className="rounded bg-brand px-5 py-2 text-sm text-white"
              >
                Mua ngay
              </button>
              <button
                onClick={() => add(p)}
                aria-label="Thêm vào giỏ"
                className="rounded border border-brand px-3 py-2 text-sm text-brand"
              >
                ♧ <span className="sr-only sm:not-sr-only">Thêm vào giỏ hàng</span>
              </button>
            </div>
          </article>
        ))}
      </div>
      {detail && (
        <Dialog title={detail.title} onClose={() => setDetail(null)}>
          <img src={asset(detail.image)} alt={detail.title} className="mx-auto max-h-80" />
          <p className="my-5 text-xl text-brand">{money(detail.price)}</p>
          <div className="flex gap-4">
            <Button onClick={() => add(detail, true)}>Mua ngay</Button>
            <Button variant="outline" onClick={() => add(detail)}>
              Thêm vào giỏ hàng
            </Button>
          </div>
        </Dialog>
      )}
      {open && (
        <Dialog title={buy ? 'Mua ngay' : 'Giỏ hàng'} onClose={() => setOpen(false)}>
          {!items.length ? (
            <p>Giỏ hàng đang trống.</p>
          ) : (
            <>
              {items.map((p) => (
                <div key={p.id} className="flex gap-3 border-b py-4">
                  <img src={asset(p.image)} alt="" className="size-16 object-contain" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold">{p.title}</h3>
                    <p>{money(p.price * cart[p.id])}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <button
                        aria-label={'Giảm ' + p.title}
                        onClick={() => change(p.id, -1)}
                        className="size-8 border"
                      >
                        −
                      </button>
                      <span>{cart[p.id]}</span>
                      <button
                        aria-label={'Tăng ' + p.title}
                        onClick={() => change(p.id, 1)}
                        disabled={cart[p.id] >= 20}
                        className="size-8 border disabled:opacity-40"
                      >
                        +
                      </button>
                      <button
                        className="ml-auto text-sm text-red-600"
                        onClick={() => change(p.id, -cart[p.id])}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <p className="my-5 text-right text-xl font-bold">
                Tổng: {money(items.reduce((n, p) => n + p.price * cart[p.id], 0))}
              </p>
              <p className="rounded bg-blue-50 p-3 text-sm">
                Giỏ hàng mẫu được lưu trên thiết bị. Dịch vụ đặt mua chưa được kết nối.
              </p>
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
