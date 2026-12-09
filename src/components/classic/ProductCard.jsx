import { memo } from 'react'
import { formatPrice, stockState } from '../../lib/format'
import { lowestSale } from '../../lib/offers'
import { useCompareStore, MAX_COMPARE } from '../../store/compareStore'
import { useWishlistStore } from '../../store/wishlistStore'
import Icon, { categoryIcon } from './icons'

function ProductCard({ p, onOpen, priority = false, className = '' }) {
  const info = lowestSale(p)
  const state = stockState(p)
  const out = state === 'out'
  const prices = (p.variants || []).map((v) => Number(v.price)).filter(Boolean)
  const from = prices.length > 1 && Math.min(...prices) !== Math.max(...prices)
  const saved = useWishlistStore((s) => s.ids.includes(p.id))
  const toggleSaved = useWishlistStore((s) => s.toggle)
  const cmpOn = useCompareStore((s) => s.ids.includes(p.id))
  const cmpFull = useCompareStore((s) => !s.ids.includes(p.id) && s.ids.length >= MAX_COMPARE)
  const toggleCmp = useCompareStore((s) => s.toggle)
  const img = p.images?.[0]

  return (
    <li className={`pc-card relative min-w-0 ${className}`}>
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-shop-line bg-white transition-shadow hover:border-ink/25 hover:shadow-soft focus-within:border-ink/25 focus-within:shadow-soft">
        <button type="button" onClick={() => onOpen(p.id)} className="group flex flex-1 flex-col text-left hover:bg-shop-bg/40 active:bg-shop-bg/60">
          <span className="relative block aspect-square w-full bg-white p-3">
            {img ? (
              <img
                src={img}
                alt=""
                width="400"
                height="400"
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                className={`h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03] ${out ? 'opacity-50 grayscale' : ''}`}
              />
            ) : (
              <span className="grid h-full w-full place-items-center rounded-lg bg-shop-bg text-ink/30" aria-hidden="true">
                <Icon name={categoryIcon(p.category)} size={56} sw={1.4} />
              </span>
            )}
            {info.on && !out && (
              <span className="absolute left-2 top-2 rounded-md bg-brand-dark px-1.5 py-0.5 text-[11px] font-bold text-white">{info.pct}% OFF</span>
            )}
          </span>
          <span className="flex flex-1 flex-col gap-0.5 px-3 pb-3">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-ink/70">{p.brand}</span>
            <span className="line-clamp-2 min-h-[2.5rem] break-words text-[13px] font-semibold leading-snug">{p.name}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              {from && <span className="text-[11px] text-ink/70">From</span>}
              <span className="text-base font-extrabold tabular-nums text-brand-dark">{formatPrice(info.sale)}</span>
              {info.on && <span className="text-xs tabular-nums text-ink/70 line-through">{formatPrice(info.mrp)}</span>}
              {info.on && <span className="text-xs font-bold text-brand-dark">{info.pct}% off</span>}
            </span>
            {state === 'low' && <span className="text-xs font-semibold text-amber-800">Only {p.stock} left</span>}
            {!out && state !== 'low' && <span className="text-xs font-semibold text-brand-dark">In stock</span>}
            {out && <span className="text-xs font-semibold text-ink/70">Out of stock</span>}
          </span>
        </button>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 border-t border-shop-line px-3 text-xs font-semibold text-ink/70 hover:bg-shop-bg/60">
          <input type="checkbox" checked={cmpOn} disabled={cmpFull} onChange={() => toggleCmp(p.id)} className="h-4 w-4 accent-brand-dark" />
          Compare
        </label>
      </div>
      <button
        type="button"
        onClick={() => toggleSaved(p.id)}
        aria-pressed={saved}
        aria-label={`${saved ? 'Remove' : 'Save'} ${p.name} ${saved ? 'from' : 'to'} saved items`}
        className="group/h absolute right-0 top-0 grid h-11 w-11 place-items-center"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white/90 shadow-soft group-hover/h:bg-white">
          <Icon name="heart" size={17} fill={saved ? 'currentColor' : 'none'} className={saved ? 'text-red-600' : 'text-ink/70'} />
        </span>
      </button>
    </li>
  )
}

export function CardSkeleton() {
  return (
    <li className="min-w-0" aria-hidden="true">
      <div className="overflow-hidden rounded-xl border border-shop-line bg-white">
        <div className="aspect-square w-full animate-pulse bg-shop-bg" />
        <div className="space-y-2 p-3">
          <div className="h-2.5 w-1/3 animate-pulse rounded bg-shop-bg" />
          <div className="h-3 w-full animate-pulse rounded bg-shop-bg" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-shop-bg" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-shop-bg" />
        </div>
      </div>
    </li>
  )
}

export default memo(ProductCard)
