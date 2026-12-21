import { useEffect, useRef, useState } from 'react'
import { Button, Link, useNavigate } from '../components'
import { Dialog } from '../components/Dialog'
import {
  publicApi,
  createIdempotencyKey,
  type ProductDto,
  type RetailCartDto,
  type RetailOrderDto,
} from '../api/public-api'
import { useApiResource, ApiResourceMessage } from '../api/use-resource'
import { listAllProducts } from '../api/catalog-data'
import { customerErrorMessage } from '../api/customer-errors'
import { label, orderStatusLabels, paymentPath } from './booking/ApiPaymentPage'

const money = (n: number, currency = 'VND') =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    n,
  )

/** Shop collection names as customers see them (category slugs are ASCII). */
const categoryLabels: Record<string, string> = {
  'movie-verse': 'Movie-verse',
  'fan-wibu': 'Fan Wibu',
  'inner-child': 'Inner Child',
  yolo: '#Yolo',
  'he-da-sac': 'Hè Đa Sắc',
}

export function ApiCineTagPage({ category }: { category: string }) {
  const navigate = useNavigate()
  const [cartOpen, setCartOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [busyVariant, setBusyVariant] = useState('')
  const [error, setError] = useState('')
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})
  const [cart, setCart] = useState<RetailCartDto | null>(null)
  const [order, setOrder] = useState<RetailOrderDto | null>(null)
  const orderKey = useRef<string | null>(null)
  const account = useApiResource('retail-account-session', () => publicApi.auth.session())
  const productsResource = useApiResource('retail-products', listAllProducts)
  const cartResource = useApiResource(
    'retail-cart:' + Boolean(account.data?.user),
    () => publicApi.retail.getCart().then(({ data }) => data),
    Boolean(account.data?.user),
  )
  const products = productsResource.data?.filter((product) => product.category === category) ?? []
  const categories = [...new Set((productsResource.data ?? []).map((product) => product.category))]
  const categoryLabel = (value: string) =>
    categoryLabels[value] ??
    value.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase())
  const cartValue = cart ?? cartResource.data ?? null
  const quantity = cartValue?.items.reduce((total, item) => total + item.quantity, 0) ?? 0

  useEffect(() => {
    const refreshAccount = () => account.retry()
    window.addEventListener('cine-auth-changed', refreshAccount)
    return () => window.removeEventListener('cine-auth-changed', refreshAccount)
  }, [account.retry])

  const changeQuantity = async (variantId: string, next: number) => {
    if (!account.data?.user) {
      window.dispatchEvent(new Event('cine-login'))
      return
    }
    setBusyVariant(variantId)
    setError('')
    try {
      const result =
        next < 1
          ? await publicApi.retail.removeCartItem(variantId)
          : await publicApi.retail.setCartItem(variantId, next)
      setCart(result.data)
      orderKey.current = null
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể cập nhật giỏ hàng. Vui lòng thử lại.'))
    } finally {
      setBusyVariant('')
    }
  }

  const checkout = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await publicApi.retail.createOrder(
        (orderKey.current ??= createIdempotencyKey()),
      )
      setOrder(result.data)
      void publicApi.retail
        .getCart()
        .then(({ data: refreshedCart }) => setCart(refreshedCart))
        .catch(() => undefined)
      setCartOpen(true)
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể tạo đơn hàng. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  const cancelOrder = async () => {
    if (!order) return
    setBusy(true)
    setError('')
    try {
      const result = await publicApi.retail.cancelOrder(order.id)
      setOrder(result.data)
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể hủy đơn hàng. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container-page py-8">
      <nav aria-label="Đường dẫn" className="mb-10 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / CineTag# / {categoryLabel(category)}
      </nav>
      <div className="mb-8 flex flex-wrap items-center gap-8">
        <h1 className="section-title">CineTag#</h1>
        <nav aria-label="Danh mục CineTag" className="flex flex-wrap items-center gap-6 text-sm">
          {categories.map((item) => (
            <Link
              key={item}
              to={'/cinetag/' + item}
              aria-current={category === item ? 'page' : undefined}
              className={
                'border-b-2 py-2 ' +
                (category === item
                  ? 'border-blue-700 font-bold text-blue-700'
                  : 'border-transparent text-gray-500')
              }
            >
              {categoryLabel(item)}
            </Link>
          ))}
        </nav>
        <button className="ml-auto text-sm text-blue-700" onClick={() => setCartOpen(true)}>
          Giỏ hàng ({quantity})
        </button>
      </div>
      <ApiResourceMessage
        state={productsResource}
        isEmpty={productsResource.status === 'ready' && products.length === 0}
        empty="Danh mục này chưa có sản phẩm được công bố."
      />
      {productsResource.status === 'ready' && products.length > 0 && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          {products.map((product: ProductDto) => {
            const variant =
              product.variants.find((item) => item.id === selectedVariants[product.id]) ??
              product.variants[0]
            const inCart =
              cartValue?.items.find((item) => item.variantId === variant?.id)?.quantity ?? 0
            return (
              <article key={product.id} className="rounded border border-gray-100 p-1 shadow-sm">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={product.title}
                    className="aspect-square w-full rounded object-cover"
                  />
                ) : (
                  <div className="grid aspect-square place-items-center rounded bg-gray-100 text-sm text-muted">
                    Ảnh đang cập nhật
                  </div>
                )}
                <h2 className="mt-2 min-h-10 text-xs leading-5">{product.title}</h2>
                {product.variants.length > 1 && (
                  <select
                    aria-label={'Phiên bản ' + product.title}
                    className="ui-input my-2"
                    value={variant?.id || ''}
                    onChange={(event) =>
                      setSelectedVariants({ ...selectedVariants, [product.id]: event.target.value })
                    }
                  >
                    {product.variants.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} · {money(item.price, item.currency)}
                      </option>
                    ))}
                  </select>
                )}
                <p className="my-1 font-semibold text-brand">
                  {variant ? money(variant.price, variant.currency) : 'Tạm hết hàng'}
                </p>
                {variant && (
                  <p
                    className={
                      'mb-2 text-xs ' +
                      (variant.availableQuantity < 1 ? 'font-semibold text-red-700' : 'text-muted')
                    }
                  >
                    {/* A lone default variant has an internal label; only real options are named. */}
                    {product.variants.length > 1 ? variant.label + ' · ' : ''}
                    {variant.availableQuantity < 1
                      ? 'Tạm hết hàng'
                      : variant.availableQuantity <= 5
                        ? `Chỉ còn ${variant.availableQuantity} sản phẩm`
                        : 'Còn hàng'}
                  </p>
                )}
                <button
                  disabled={
                    !variant ||
                    variant.availableQuantity < 1 ||
                    inCart >= Math.min(8, variant.availableQuantity) ||
                    busyVariant === variant?.id
                  }
                  onClick={() => variant && changeQuantity(variant.id, inCart + 1)}
                  className="rounded bg-brand px-5 py-2 text-sm text-white disabled:opacity-40"
                >
                  {variant && variant.availableQuantity < 1 ? 'Hết hàng' : 'Thêm vào giỏ'}
                </button>
              </article>
            )
          })}
        </div>
      )}
      {productsResource.status === 'error' && <ApiResourceMessage state={productsResource} />}
      {!account.data?.user && (
        <p className="mt-8 rounded bg-blue-50 p-4 text-sm">
          Đăng nhập để thêm sản phẩm vào giỏ hàng.{' '}
          <button
            className="font-semibold text-brand"
            onClick={() => window.dispatchEvent(new Event('cine-login'))}
          >
            Đăng nhập
          </button>
        </p>
      )}
      {account.status === 'error' && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          Không thể tải trạng thái tài khoản.
        </p>
      )}
      {cartOpen && (
        <Dialog
          title={order ? 'Đơn hàng đã tạo' : 'Giỏ hàng'}
          onClose={() => {
            setCartOpen(false)
            setOrder(null)
          }}
        >
          {order ? (
            <div className="space-y-3">
              <p>
                Mã đơn <strong>{order.id}</strong>
              </p>
              <p>
                Trạng thái: <strong>{label(orderStatusLabels, order.status)}</strong>
              </p>
              <p>
                Tổng tiền: <strong>{money(order.totalAmount, order.currency)}</strong>
              </p>
              {order.status === 'awaiting_payment' && (
                <>
                  <p className="rounded bg-amber-50 p-3 text-sm">
                    Sản phẩm được giữ đến{' '}
                    {new Date(order.expiresAt).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    . Vui lòng thanh toán trước thời điểm này.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      disabled={busy}
                      onClick={() => navigate(paymentPath('retail', order.id))}
                    >
                      Thanh toán với VNPAY
                    </Button>
                    <Button variant="outline" disabled={busy} onClick={cancelOrder}>
                      {busy ? 'Đang xử lý…' : 'Hủy đơn hàng'}
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : !account.data?.user ? (
            <div className="space-y-3 text-sm">
              <p>Đăng nhập để xem và quản lý giỏ hàng.</p>
              <button
                className="font-semibold text-brand"
                onClick={() => window.dispatchEvent(new Event('cine-login'))}
              >
                Đăng nhập
              </button>
            </div>
          ) : (
            <>
              <ApiResourceMessage state={cartResource} />
              {(cartValue?.items.length ?? 0) === 0 ? (
                <p>Giỏ hàng đang trống.</p>
              ) : (
                <div className="space-y-3">
                  {cartValue?.items.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex flex-wrap items-center gap-3 border-b py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <strong>{item.productTitle}</strong>
                        <p className="text-xs text-muted">
                          {item.variantLabel} · {item.sku}
                        </p>
                        <p className="text-sm">
                          {item.unitAmount === null || item.currency === null
                            ? 'Chưa có giá'
                            : money(item.unitAmount * item.quantity, item.currency)}
                        </p>
                      </div>
                      <button
                        disabled={busyVariant === item.variantId}
                        onClick={() => changeQuantity(item.variantId, item.quantity - 1)}
                        className="size-8 border"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        disabled={busyVariant === item.variantId || item.quantity >= 8}
                        onClick={() => changeQuantity(item.variantId, item.quantity + 1)}
                        className="size-8 border"
                      >
                        +
                      </button>
                      <button
                        disabled={busyVariant === item.variantId}
                        onClick={() => changeQuantity(item.variantId, 0)}
                        className="text-sm text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <p className="rounded bg-blue-50 p-3 text-xs">
                    Máy chủ kiểm tra lại giá và tồn kho khi tạo đơn.
                  </p>
                  <Button
                    disabled={busy || cartValue?.items.some((item) => !item.available)}
                    onClick={checkout}
                  >
                    {busy ? 'Đang xử lý…' : 'Tạo đơn hàng'}
                  </Button>
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </div>
  )
}
