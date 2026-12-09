import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="h-screen-dvh grid place-items-center bg-offwhite px-6 text-center pt-safe pb-safe">
      <div>
        <p className="font-display text-6xl font-extrabold text-ink">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-wide uppercase">Page not found</h1>
        <p className="mt-2 text-sm text-ink/70">That page does not exist. Head back to the store.</p>
        <Link to="/" replace className="mt-5 inline-flex min-h-tap items-center rounded-pill bg-ink px-6 font-semibold text-white">
          Back to the store
        </Link>
      </div>
    </main>
  )
}
