import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function OwnerLogin() {
  const { isOwner, loading, init, login, lockUntil } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    init()
  }, [init])

  // Tick only while a lock is active
  useEffect(() => {
    if (lockUntil <= Date.now()) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [lockUntil])

  const wait = Math.max(0, Math.ceil((lockUntil - now) / 1000))

  if (!loading && isOwner) return <Navigate to={location.state?.from || '/owner'} replace />

  async function onSubmit(e) {
    e.preventDefault()
    if (busy || wait > 0) return
    setBusy(true)
    setError('')
    const res = await login(email, password)
    setBusy(false)
    if (res.ok) navigate(location.state?.from || '/owner', { replace: true })
    else {
      setError(res.error)
      setPassword('')
    }
  }

  return (
    <main className="h-screen-dvh bg-offwhite grid place-items-center px-4 pt-safe pb-safe">
      <form
        onSubmit={onSubmit}
        className="glass w-full max-w-sm rounded-3xl p-6 space-y-4"
        aria-describedby={error ? 'login-error' : undefined}
      >
        <div className="text-center mb-2">
          <p className="font-display text-3xl font-extrabold tracking-wide leading-none">Sun Infotech</p>
          <p className="text-[11px] tracking-[0.3em] text-wood-dark mt-1">OWNER ACCESS</p>
        </div>

        <label className="block">
          <span className="sr-only">Email</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="username"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-tap rounded-2xl bg-white/80 border border-beige px-4 outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="sr-only">Password</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-tap rounded-2xl bg-white/80 border border-beige px-4 outline-none focus:border-brand"
          />
        </label>

        {error && (
          <p id="login-error" role="alert" className="text-sm text-red-600 text-center">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || wait > 0}
          className="w-full min-h-tap rounded-pill bg-ink text-white font-semibold disabled:opacity-50"
        >
          {busy ? 'Signing in…' : wait > 0 ? `Try again in ${wait}s` : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
