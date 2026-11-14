import { useEffect, useRef, useState, type FormEvent } from 'react'
import { publicApi } from './api/public-api'

type AuthLinkState = 'checking' | 'verified' | 'recovery' | 'done' | 'error'

export function AuthLinkLanding() {
  const started = useRef(false)
  const [state, setState] = useState<AuthLinkState>('checking')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (started.current) return
    started.current = true
    const url = new URL(window.location.href)
    const tokenHash = url.searchParams.get('tokenHash')
    const type = url.searchParams.get('type')
    if (!tokenHash || (type !== 'signup' && type !== 'email' && type !== 'recovery')) {
      setErrorMessage('Liên kết xác minh không hợp lệ hoặc đã hết hạn.')
      setState('error')
      return
    }
    window.history.replaceState({}, '', url.pathname)
    void publicApi.auth
      .verify({ tokenHash, type })
      .then(() => setState(type === 'recovery' ? 'recovery' : 'verified'))
      .catch(() => {
        setErrorMessage(
          'Liên kết xác minh không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới và thử lại.',
        )
        setState('error')
      })
  }, [])

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await publicApi.auth.updatePassword(password)
      setState('done')
    } catch {
      setErrorMessage('Không thể cập nhật mật khẩu. Vui lòng thử lại.')
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7f8] px-5 py-16 text-center text-[#202027]">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 shadow-xl sm:p-12">
        <p className="text-xs font-black uppercase tracking-[.2em] text-brand">CineVerse Cinema</p>
        {state === 'checking' && <h1 className="mt-4 text-2xl font-black">Đang kiểm tra liên kết…</h1>}
        {state === 'verified' && (
          <>
            <h1 className="mt-4 text-2xl font-black">Đã xác minh email</h1>
            <p className="mt-3 text-sm text-[#65656e]">Tài khoản CineVerse của bạn đã sẵn sàng.</p>
            <button
              className="mt-6 rounded-xl bg-brand px-5 py-3 font-bold text-white"
              onClick={() => (window.location.href = '/')}
            >
              Tiếp tục
            </button>
          </>
        )}
        {state === 'recovery' && (
          <>
            <h1 className="mt-4 text-2xl font-black">Đặt mật khẩu mới</h1>
            <form className="mt-6 grid gap-4 text-left" onSubmit={savePassword}>
              <label className="grid gap-2 text-sm font-semibold">
                Mật khẩu mới (tối thiểu 12 ký tự)
                <input
                  autoComplete="new-password"
                  className="rounded-xl border border-[#d8d8df] px-4 py-3"
                  minLength={12}
                  maxLength={128}
                  required
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {errorMessage && <p className="text-sm text-red-700">{errorMessage}</p>}
              <button className="rounded-xl bg-brand px-5 py-3 font-bold text-white" type="submit">
                Lưu mật khẩu
              </button>
            </form>
          </>
        )}
        {state === 'done' && (
          <>
            <h1 className="mt-4 text-2xl font-black">Đã cập nhật mật khẩu</h1>
            <p className="mt-3 text-sm text-[#65656e]">Bạn có thể tiếp tục sử dụng CineVerse.</p>
            <button
              className="mt-6 rounded-xl bg-brand px-5 py-3 font-bold text-white"
              onClick={() => (window.location.href = '/')}
            >
              Tiếp tục
            </button>
          </>
        )}
        {state === 'error' && (
          <>
            <h1 className="mt-4 text-2xl font-black">Liên kết không khả dụng</h1>
            <p className="mt-3 text-sm text-[#65656e]">{errorMessage}</p>
            <button
              className="mt-6 rounded-xl bg-brand px-5 py-3 font-bold text-white"
              onClick={() => (window.location.href = '/')}
            >
              Về trang chủ CineVerse
            </button>
          </>
        )}
      </section>
    </main>
  )
}
