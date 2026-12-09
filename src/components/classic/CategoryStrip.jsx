import { useEffect, useMemo, useRef, useState } from 'react'
import { formatPrice, stockState } from '../../lib/format'
import { lowestSale } from '../../lib/offers'
import { TAB_ZONE } from '../../lib/filters'
import Icon, { categoryIcon } from './icons'

/* Desktop category strip under the header. Hover (or ArrowDown on a tab) opens a panel with the brands and
   top products of that category. Enter / click opens the category. Esc closes, Tab moves on and closes. */
export default function CategoryStrip({ tabs, active, products, onPickCat, onPickBrand, onOpenProduct, right }) {
  const [openId, setOpenId] = useState(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const hasPanel = (id) => id !== 'services'
  const enter = (id) => { clearTimeout(timer.current); setOpenId(hasPanel(id) ? id : null) }
  const leave = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpenId(null), 140) }
  const close = () => { clearTimeout(timer.current); setOpenId(null) }

  const data = useMemo(() => {
    if (!openId) return null
    const pool = openId === 'all' ? products : products.filter((p) => (TAB_ZONE[openId] || []).includes(p.category))
    const counts = new Map()
    pool.forEach((p) => p.brand && counts.set(p.brand, (counts.get(p.brand) || 0) + 1))
    const brands = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([n]) => n)
    const top = pool
      .filter((p) => stockState(p) !== 'out')
      .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || lowestSale(b).pct - lowestSale(a).pct)
      .slice(0, 4)
    return { brands, top }
  }, [openId, products])

  const onTabKey = (e, id) => {
    if (e.key === 'ArrowDown' && hasPanel(id)) {
      e.preventDefault()
      enter(id)
      requestAnimationFrame(() => e.currentTarget.closest('li')?.querySelector('[data-first]')?.focus())
    }
  }
  const onItemKey = (e) => {
    if (e.key === 'Escape' && openId) {
      e.stopPropagation()
      const btn = e.currentTarget.querySelector('[data-tab]')
      close()
      btn?.focus()
    }
  }

  return (
    <nav aria-label="Shop categories" className="relative border-t border-shop-line">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-6">
        <ul className="flex min-w-0 items-center">
          {tabs.map((t) => {
            const on = active === t.id
            const label = t.id === 'all' ? t.label : String(t.label).toLowerCase()
            const isOpen = openId === t.id
            return (
              <li
                key={t.id}
                onMouseEnter={() => enter(t.id)}
                onMouseLeave={leave}
                onKeyDown={onItemKey}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close() }}
              >
                <button
                  type="button"
                  data-tab
                  aria-current={on ? 'true' : undefined}
                  aria-expanded={hasPanel(t.id) ? isOpen : undefined}
                  onClick={() => { close(); onPickCat(t.id) }}
                  onKeyDown={(e) => onTabKey(e, t.id)}
                  className={`relative flex min-h-[44px] items-center gap-1.5 border-b-2 px-4 text-sm capitalize hover:bg-shop-bg ${on ? 'border-brand-dark font-bold text-brand-dark' : 'border-transparent font-semibold text-ink'}`}
                >
                  {label}
                  {hasPanel(t.id) && <Icon name="chevron" size={12} className={`transition-transform ${isOpen ? 'rotate-90' : ''}`} />}
                </button>

                {isOpen && data && (
                  <div role="group" aria-label={`Brands and top products in ${label}`} className="absolute inset-x-0 top-full z-50 border-y border-shop-line bg-white shadow-soft">
                    <div className="mx-auto grid max-w-[1400px] grid-cols-[220px_minmax(0,1fr)] gap-6 px-6 py-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-ink/70">Brands</p>
                        {data.brands.length === 0 ? (
                          <p className="mt-2 text-sm text-ink/70">No brands yet.</p>
                        ) : (
                          <ul className="mt-1">
                            {data.brands.map((b, i) => (
                              <li key={b}>
                                <button type="button" data-first={i === 0 ? '' : undefined} onClick={() => { close(); onPickBrand(t.id, b) }} className="flex min-h-[40px] w-full items-center rounded-md px-2 text-left text-sm font-semibold hover:bg-shop-bg">{b}</button>
                              </li>
                            ))}
                          </ul>
                        )}
                        <button type="button" data-first={data.brands.length === 0 ? '' : undefined} onClick={() => { close(); onPickCat(t.id) }} className="mt-2 min-h-[40px] rounded-md px-2 text-sm font-bold text-brand-dark hover:underline">See all {label}</button>
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-ink/70">Top products</p>
                        {data.top.length === 0 ? (
                          <p className="mt-2 text-sm text-ink/70">Nothing in stock right now.</p>
                        ) : (
                          <ul className="mt-2 grid grid-cols-4 gap-3">
                            {data.top.map((p) => {
                              const info = lowestSale(p)
                              return (
                                <li key={p.id}>
                                  <button type="button" onClick={() => { close(); onOpenProduct(p.id) }} className="flex w-full flex-col gap-2 rounded-lg border border-shop-line p-2 text-left hover:border-ink/30 hover:shadow-soft">
                                    <span className="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-md bg-white text-ink/30">
                                      {p.images?.[0] ? <img src={p.images[0]} alt="" width="200" height="150" loading="lazy" className="h-full w-full object-contain" /> : <Icon name={categoryIcon(p.category)} size={40} sw={1.4} />}
                                    </span>
                                    <span className="line-clamp-2 min-h-[2.25rem] break-words text-[13px] font-semibold leading-snug">{p.name}</span>
                                    <span className="flex items-baseline gap-1.5">
                                      <span className="text-sm font-extrabold tabular-nums">{formatPrice(info.sale)}</span>
                                      {info.on && <span className="text-xs font-bold text-brand-dark">{info.pct}% off</span>}
                                    </span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {right}
      </div>
    </nav>
  )
}
