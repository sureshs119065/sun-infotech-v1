import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore, zoneForCategory } from '../store/cameraStore'
import { useCompareStore } from '../store/compareStore'
import { resolveColor } from '../scenes/models/colorway'
import { formatPrice, stockState } from '../lib/format'
import { lowestSale } from '../lib/offers'
import useViewport from '../hooks/useViewport'

/* Comparison (step 5C). Desktop: slide-up table, one column per product. Mobile: slide-up sheet with
   swipeable cards (native scroll-snap) and page dots. Prices and stock stay live. */
const STOCK_TXT = { out: 'Out of stock', low: (n) => `Only ${n} left`, in: 'In stock' }
const STOCK_CLS = { out: 'text-ink/70', low: 'text-wood-dark', in: 'text-brand-dark' }
const stockText = (p) => {
  const s = stockState(p)
  return typeof STOCK_TXT[s] === 'function' ? STOCK_TXT[s](p.stock) : STOCK_TXT[s]
}
const specKeys = (list) => [...new Set(list.flatMap((p) => Object.keys(p.specs || {})))].filter((k) => k.toLowerCase() !== 'type')

const Swatch = ({ p }) =>
  p.colorway ? (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-3.5 h-3.5 rounded-full ring-1 ring-ink/15" style={{ background: resolveColor(p.colorway) }} aria-hidden="true" />
      {p.colorway}
    </span>
  ) : (
    '—'
  )

const Configs = ({ p }) => (p.variants?.length ? p.variants.map((v) => v.label).join(' · ') : '—')

function Table({ list, lowest, onRemove, onView }) {
  const keys = specKeys(list)
  const th = 'text-left align-top p-3 font-normal text-ink/70 text-xs uppercase tracking-wider w-32 sticky left-0 bg-white z-10 border-b border-ink/5'
  const td = 'align-top p-3 border-b border-ink/5 text-sm text-ink min-w-[13rem]'
  const row = (label, render) => (
    <tr key={label}>
      <th scope="row" className={th}>{label}</th>
      {list.map((p) => (
        <td key={p.id} className={td}>{render(p)}</td>
      ))}
    </tr>
  )
  return (
    <table className="w-full border-separate border-spacing-0">
      <thead>
        <tr>
          <th className="sticky left-0 bg-white z-10 w-32" />
          {list.map((p) => (
            <th key={p.id} scope="col" className="text-left align-top p-3 min-w-[13rem] border-b border-ink/10">
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-ink/70">{p.brand}</p>
              <p className="font-display text-xl font-extrabold leading-tight text-ink">{p.name}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => onView(p)} className="min-h-[36px] rounded-pill bg-ink px-3.5 text-xs font-bold text-white">View</button>
                <button type="button" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.name} from comparison`} className="min-h-[36px] rounded-pill border border-ink/15 px-3 text-xs font-semibold text-ink">Remove</button>
              </div>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {row('Price', (p) => (
          <span className={`font-extrabold text-base tabular-nums ${p.id === lowest ? 'text-brand-dark' : ''}`}>
            {p.variants?.length > 1 ? 'From ' : ''}{formatPrice(lowestSale(p).sale)}{lowestSale(p).on && <span className="ml-1.5 text-xs font-semibold text-ink/50 line-through">{formatPrice(lowestSale(p).mrp)}</span>}
            {p.id === lowest && <span className="ml-2 rounded-pill bg-brand/15 px-2 py-0.5 text-[11px] font-semibold">Lowest</span>}
          </span>
        ))}
        {row('Colorway', (p) => <Swatch p={p} />)}
        {row('Configs', (p) => <Configs p={p} />)}
        {keys.map((k) => row(k, (p) => (p.specs?.[k] != null ? String(p.specs[k]) : '—')))}
        {row('Stock', (p) => <span className={`font-semibold ${STOCK_CLS[stockState(p)]}`}>{stockText(p)}</span>)}
      </tbody>
    </table>
  )
}

function Cards({ list, lowest, onRemove, onView }) {
  const [page, setPage] = useState(0)
  const box = useRef(null)
  const keys = specKeys(list)
  const onScroll = () => {
    const el = box.current
    if (!el) return
    const card = el.firstElementChild
    const step = card ? card.offsetWidth + 12 : el.clientWidth
    setPage(Math.round(el.scrollLeft / step))
  }
  return (
    <>
      <div ref={box} onScroll={onScroll} className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar px-4 pb-2" role="list" aria-label="Compared products, swipe sideways">
        {list.map((p) => (
          <article key={p.id} role="listitem" className="snap-center shrink-0 w-[86%] rounded-3xl bg-offwhite p-4 space-y-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-ink/70">{p.brand}</p>
              <h3 className="font-display text-2xl font-extrabold leading-tight text-ink">{p.name}</h3>
            </div>
            <p className={`text-xl font-extrabold tabular-nums ${p.id === lowest ? 'text-brand-dark' : 'text-ink'}`}>
              {p.variants?.length > 1 ? 'From ' : ''}{formatPrice(lowestSale(p).sale)}{lowestSale(p).on && <span className="ml-1.5 text-xs font-semibold text-ink/50 line-through">{formatPrice(lowestSale(p).mrp)}</span>}
              {p.id === lowest && <span className="ml-2 align-middle rounded-pill bg-brand/15 px-2 py-0.5 text-[11px] font-semibold">Lowest</span>}
            </p>
            <dl className="rounded-2xl bg-white divide-y divide-ink/5 text-sm">
              {[['Colorway', <Swatch p={p} />], ['Configs', <Configs p={p} />], ...keys.map((k) => [k, p.specs?.[k] != null ? String(p.specs[k]) : '—']), ['Stock', <span className={`font-semibold ${STOCK_CLS[stockState(p)]}`}>{stockText(p)}</span>]].map(([k, v], i) => (
                <div key={i} className="flex justify-between gap-3 px-3 py-2.5">
                  <dt className="text-ink/70 shrink-0">{k}</dt>
                  <dd className="text-right font-medium text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => onView(p)} className="min-h-tap rounded-pill bg-ink text-sm font-bold text-white">View</button>
              <button type="button" onClick={() => onRemove(p.id)} className="min-h-tap rounded-pill border border-ink/15 bg-white text-sm font-semibold text-ink">Remove</button>
            </div>
          </article>
        ))}
      </div>
      {list.length > 1 && (
        <div className="flex justify-center gap-1.5 pt-2" aria-hidden="true">
          {list.map((p, i) => (
            <span key={p.id} className={`h-1.5 rounded-full transition-all ${i === page ? 'w-5 bg-ink' : 'w-1.5 bg-ink/25'}`} />
          ))}
        </div>
      )}
    </>
  )
}

export default function ComparePanel({ products }) {
  const ids = useCompareStore((s) => s.ids)
  const open = useCompareStore((s) => s.open)
  const closePanel = useCompareStore((s) => s.closePanel)
  const remove = useCompareStore((s) => s.remove)
  const clear = useCompareStore((s) => s.clear)
  const openProduct = useCameraStore((s) => s.openProduct)
  const setUiOpen = useCameraStore((s) => s.setUiOpen)
  const { isMobile } = useViewport()
  const ref = useRef(null)

  const list = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean)
  const lowest = list.length > 1 ? list.reduce((a, b) => (lowestSale(b).sale < lowestSale(a).sale ? b : a)).id : null

  // Products deleted live drop out of the list
  useEffect(() => {
    if (!products.length) return
    ids.filter((id) => !products.some((p) => p.id === id)).forEach(remove)
  }, [products, ids, remove])

  // While open: Esc closes only this panel
  useEffect(() => {
    if (!open) return
    setUiOpen(true)
    ref.current?.focus()
    const onKey = (e) => e.key === 'Escape' && closePanel()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      setUiOpen(false)
    }
  }, [open, closePanel, setUiOpen])

  const onView = (p) => {
    closePanel()
    const zone = zoneForCategory(p.category)
    if (zone) openProduct(p.id, { zone })
  }

  return (
    <AnimatePresence>
      {open && list.length > 0 && (
        <>
          <motion.div
            key="cmp-bg"
            className="fixed inset-0 z-[50] bg-ink/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closePanel}
            aria-hidden="true"
          />
          <motion.section
            key="cmp-panel"
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Compare products"
            className={`fixed z-[51] bg-white shadow-glass outline-none flex flex-col ${
              isMobile ? 'inset-x-0 bottom-0 rounded-t-[28px] max-h-[88dvh]' : 'left-1/2 bottom-0 w-[min(64rem,calc(100vw-3rem))] -translate-x-1/2 rounded-t-[28px] max-h-[78dvh]'
            }`}
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
          >
            <header className="shrink-0 flex items-center justify-between gap-3 px-4 pt-4 pb-3">
              <h2 className="font-display text-2xl font-extrabold text-ink">Compare ({list.length}/3)</h2>
              <div className="flex items-center gap-1">
                <button type="button" onClick={clear} className="min-h-tap px-3 rounded-pill text-sm font-semibold text-ink/70 active:bg-ink/5">Clear</button>
                <button type="button" onClick={closePanel} aria-label="Close comparison" className="tap rounded-full bg-ink/5 text-ink active:bg-ink/10">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            </header>
            <div className={`min-h-0 flex-1 ${isMobile ? 'overflow-y-auto pb-4' : 'overflow-auto px-2 pb-4'}`} style={{ overscrollBehavior: 'contain' }}>
              {list.length === 1 && <p className="px-4 pb-3 text-sm text-ink/70">Add one more product to compare side by side.</p>}
              {isMobile ? (
                <Cards list={list} lowest={lowest} onRemove={remove} onView={onView} />
              ) : (
                <Table list={list} lowest={lowest} onRemove={remove} onView={onView} />
              )}
            </div>
          </motion.section>
        </>
      )}
    </AnimatePresence>
  )
}
