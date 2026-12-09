import { useMemo } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { stockState, productTitle } from '../../lib/format'

/* Owner dashboard (7B): total products, low-stock alerts, out-of-stock list, active services count.
   Reads the live data shared by OwnerLayout, so it updates as products change. */

const CATEGORY = { laptop: 'Laptop', desktop: 'Desktop', phone: 'Phone', accessory: 'Accessory' }

function Stat({ label, value, tone = 'text-ink', hint }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-soft">
      <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">{label}</p>
      <p className={`mt-1 font-display text-4xl font-extrabold leading-none tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="mt-1.5 text-xs text-ink/70">{hint}</p>}
    </div>
  )
}

function StockList({ title, empty, items, chip, chipCls }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-soft" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold">{title}</h2>
        <Link to="/owner/products" className="tap text-sm font-semibold text-brand-dark">Manage</Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-2 rounded-xl bg-offwhite px-3 py-4 text-center text-sm text-ink/70">{empty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-ink/5">
          {items.map((p) => (
            <li key={p.id} className="flex min-h-[52px] items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{productTitle(p)}</p>
                <p className="text-xs text-ink/70">{CATEGORY[p.category] || p.category}{p.brand ? ` · ${p.brand}` : ''}</p>
              </div>
              <span className={`shrink-0 rounded-pill px-2.5 py-1 text-xs font-bold ${chipCls}`}>{chip(p)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Dashboard() {
  const { products = [], services = [], loading, source, liveStatus, reload } = useOutletContext()

  const { low, out, active } = useMemo(
    () => ({
      low: products.filter((p) => stockState(p) === 'low').sort((a, b) => a.stock - b.stock),
      out: products.filter((p) => stockState(p) === 'out'),
      active: services.filter((s) => s.active !== false).length,
    }),
    [products, services]
  )

  const status =
    source !== 'supabase' ? { text: 'Demo data', cls: 'bg-wood/20 text-wood-dark' }
    : liveStatus === 'live' ? { text: 'Live', cls: 'bg-brand/15 text-brand-dark' }
    : liveStatus === 'offline' ? { text: 'Reconnecting…', cls: 'bg-ink/10 text-ink/70' }
    : { text: 'Connecting…', cls: 'bg-ink/10 text-ink/70' }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <span className={`rounded-pill px-2.5 py-1 text-xs font-bold ${status.cls}`} role="status">{status.text}</span>
          <button type="button" onClick={reload} disabled={loading} aria-label="Refresh data" className="tap rounded-full bg-white shadow-soft active:bg-ink/5 disabled:opacity-40">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={loading ? 'animate-spin' : ''}>
              <path d="M20 11a8 8 0 10-2.3 5.7" /><path d="M20 4v7h-7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total products" value={products.length} />
        <Stat label="Low stock" value={low.length} tone={low.length ? 'text-wood-dark' : 'text-ink'} hint="3 or fewer left" />
        <Stat label="Out of stock" value={out.length} tone={out.length ? 'text-red-600' : 'text-ink'} />
        <Stat label="Active services" value={active} hint={services.length > active ? `${services.length - active} hidden` : undefined} />
      </div>

      <StockList title="Low-stock alerts" empty="Nothing running low." items={low} chip={(p) => `${p.stock} left`} chipCls="bg-wood/20 text-wood-dark" />
      <StockList title="Out of stock" empty="Everything is in stock." items={out} chip={() => 'Out'} chipCls="bg-red-100 text-red-700" />
    </div>
  )
}
