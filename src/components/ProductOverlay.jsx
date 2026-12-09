import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimation, useDragControls } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import { useSelectionStore, resolveSelection } from '../store/selectionStore'
import { resolveColor } from '../scenes/models/colorway'
import { formatPrice, stockState } from '../lib/format'
import { priceInfo } from '../lib/offers'
import useViewport from '../hooks/useViewport'
import ProductViewer from './ProductViewer'
import CompareToggle from './CompareToggle'

/* Product Detail Overlay (step 5A). Desktop: split view (viewer + white card). Mobile: bottom sheet
   with a drag handle and three snap points. The camera is already closing in (cameraStore) and the
   backdrop dims the room. `actions(product, selection)` is where 5B plugs in Add to Cart / Buy Now. */

const CATEGORY = { laptop: 'Laptop', desktop: 'Desktop', phone: 'Smartphone', accessory: 'Accessory' }
const STOCK = {
  out: { text: 'Out of stock', dot: 'bg-ink/40', cls: 'text-ink/70' },
  low: { text: (n) => `Only ${n} left`, dot: 'bg-wood', cls: 'text-wood-dark' },
  in: { text: 'In stock', dot: 'bg-brand', cls: 'text-brand-dark' },
}

function Close({ onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close product details" className="tap shrink-0 rounded-full bg-ink/5 text-ink active:bg-ink/10">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  )
}

function DetailCard({ product, onClose, actions, bottomPad = false }) {
  const sel = useSelectionStore()
  const r = resolveSelection(product, sel)
  const state = stockState(product)
  const st = STOCK[state]
  const specs = Object.entries(product.specs || {}).filter(([k]) => k.toLowerCase() !== 'type')
  const variants = product.variants || []
  const stockText = typeof st.text === 'function' ? st.text(product.stock) : st.text

  return (
    <div className={`p-5 space-y-5 ${bottomPad ? 'pb-40' : 'pb-6'}`}>
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-ink/70">
            {CATEGORY[product.category] || 'Product'}
            {product.brand ? ` · ${product.brand}` : ''}
          </p>
          <h2 id="product-title" className="mt-1 font-display text-[1.75rem] leading-[1.05] font-extrabold text-ink">
            {product.name}
          </h2>
        </div>
        <Close onClick={onClose} />
      </header>

      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-baseline gap-x-2 text-2xl font-extrabold text-ink tabular-nums">
            {formatPrice(r.unit)}
            {r.onSale && <span className="text-sm font-semibold text-ink/50 line-through">{formatPrice(r.mrp)}</span>}
          </p>
          {r.onSale && <p className="mt-0.5 inline-block rounded-pill bg-brand/15 px-2.5 py-0.5 text-xs font-bold text-brand-dark">{r.pct}% OFF · You save {formatPrice(r.save)}</p>}
        </div>
        {product.colorway && (
          <p className="flex items-center gap-2 text-sm text-ink/70">
            <span className="w-4 h-4 rounded-full ring-1 ring-ink/15" style={{ background: resolveColor(product.colorway) }} aria-hidden="true" />
            {product.colorway}
          </p>
        )}
      </div>

      {variants.length > 0 && (
        <fieldset>
          <legend className="text-xs font-semibold uppercase tracking-wider text-ink/70 mb-2">Configuration</legend>
          <div className="grid grid-cols-2 xs:grid-cols-3 gap-2" role="radiogroup">
            {variants.map((v, i) => {
              const on = i === r.variantIdx
              return (
                <button
                  key={v.label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => sel.setVariant(i)}
                  className={`min-h-tap rounded-xl px-2 py-1.5 text-center border transition-colors ${on ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-ink/15 active:bg-ink/5'}`}
                >
                  <span className="block text-sm font-semibold leading-tight">{v.label}</span>
                  <span className={`block text-[11px] tabular-nums ${on ? 'text-white/70' : 'text-ink/70'}`}>{formatPrice(priceInfo(product, v.price).sale)}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      )}

      {specs.length > 0 && (
        <dl className="rounded-2xl bg-offwhite divide-y divide-ink/5 text-sm">
          {specs.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-3.5 py-2.5">
              <dt className="text-ink/70">{k}</dt>
              <dd className="text-right font-medium text-ink">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className={`flex items-center gap-2 text-sm font-semibold ${st.cls}`} role="status">
          <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} aria-hidden="true" />
          {stockText}
        </p>
        <div className="flex items-center rounded-pill border border-ink/15 bg-white" role="group" aria-label="Quantity">
          <button type="button" disabled={r.qty <= 1} onClick={() => sel.setQty(r.qty - 1)} aria-label="Decrease quantity" className="tap rounded-full text-xl font-semibold disabled:opacity-30">
            −
          </button>
          <output className="min-w-[2rem] text-center font-bold tabular-nums" aria-live="polite">
            {r.qty}
          </output>
          <button type="button" disabled={r.qty >= r.maxQty} onClick={() => sel.setQty(r.qty + 1)} aria-label="Increase quantity" className="tap rounded-full text-xl font-semibold disabled:opacity-30">
            +
          </button>
        </div>
      </div>

      {r.qty > 1 && (
        <p className="text-sm text-ink/70 text-right tabular-nums">
          Total <span className="font-bold text-ink">{formatPrice(r.total)}</span>
        </p>
      )}

      <CompareToggle productId={product.id} />

      {actions?.(product, r)}
    </div>
  )
}

function Backdrop({ onClose }) {
  return (
    <motion.div
      className="fixed inset-0 z-[44] bg-ink/45 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
      aria-hidden="true"
    />
  )
}

// Desktop: viewer + white card side by side
function Split({ product, onClose, actions }) {
  const ref = useRef(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <>
      <Backdrop onClose={onClose} />
      <motion.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        className="fixed inset-0 z-[45] grid place-items-center p-6 pointer-events-none outline-none"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        <div className="pointer-events-auto flex gap-4 w-full max-w-5xl" style={{ height: 'min(82dvh, 680px)' }}>
          <ProductViewer product={product} className="flex-1 min-w-0 glass rounded-[28px] p-3" />
          <div className="w-[26rem] shrink-0 bg-white rounded-[28px] shadow-glass overflow-y-auto">
            <DetailCard product={product} onClose={onClose} actions={actions} />
          </div>
        </div>
      </motion.div>
    </>
  )
}

// Mobile: bottom sheet, snap points = visible share of the screen (peek / half / full)
const SNAPS = [0.92, 0.62, 0.34]

function Sheet({ product, onClose, actions, height }) {
  const sel = useSelectionStore()
  const selection = resolveSelection(product, sel)
  const H = height * SNAPS[0]
  const offsets = SNAPS.map((s) => H - height * s) // translateY per snap
  const controls = useAnimation()
  const drag = useDragControls()
  const [snap, setSnap] = useState(1)
  const ref = useRef(null)

  useEffect(() => {
    controls.start({ y: offsets[snap], transition: { type: 'spring', stiffness: 320, damping: 34 } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, height])
  useEffect(() => ref.current?.focus(), [])

  const onDragEnd = (_, info) => {
    const projected = offsets[snap] + info.offset.y + info.velocity.y * 0.18
    if (projected > offsets[2] + height * 0.14) return onClose()
    let best = 0
    offsets.forEach((o, i) => {
      if (Math.abs(o - projected) < Math.abs(offsets[best] - projected)) best = i
    })
    setSnap(best)
    controls.start({ y: offsets[best], transition: { type: 'spring', stiffness: 320, damping: 34 } })
  }

  return (
    <>
      <Backdrop onClose={onClose} />
      <motion.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-title"
        className="fixed inset-x-0 bottom-0 z-[45] bg-white rounded-t-[28px] shadow-glass flex flex-col outline-none"
        style={{ height: H, paddingBottom: 'env(safe-area-inset-bottom)' }}
        initial={{ y: H }}
        animate={controls}
        exit={{ y: H, transition: { duration: 0.22 } }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: offsets[0], bottom: offsets[2] + height * 0.2 }}
        dragElastic={0.06}
        onDragEnd={onDragEnd}
      >
        <div
          className="shrink-0 grid place-items-center h-8 cursor-grab"
          style={{ touchAction: 'none' }}
          onPointerDown={(e) => drag.start(e)}
          onClick={() => setSnap((s) => (s === 0 ? 1 : 0))}
          role="button"
          aria-label="Resize product sheet"
        >
          <span className="w-10 h-1.5 rounded-full bg-ink/20" />
        </div>
        <div className={`flex-1 min-h-0 ${snap === 0 ? 'overflow-y-auto' : 'overflow-hidden'}`} style={{ overscrollBehavior: 'contain' }}>
          <ProductViewer product={product} className="px-3" />
          <DetailCard product={product} onClose={onClose} bottomPad />
        </div>
      </motion.div>
      {actions && (
        <motion.div
          className="fixed inset-x-0 bottom-0 z-[46] bg-white/95 backdrop-blur-xl border-t border-ink/10 px-4 pt-2.5 shadow-glass"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120, transition: { duration: 0.2 } }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        >
          {actions(product, selection)}
        </motion.div>
      )}
    </>
  )
}

export default function ProductOverlay({ products, actions }) {
  const mode = useCameraStore((s) => s.mode)
  const id = useCameraStore((s) => s.activeProduct)
  const closeProduct = useCameraStore((s) => s.closeProduct)
  const reset = useSelectionStore((s) => s.reset)
  const { isMobile, height } = useViewport()

  const product = mode === 'product' ? products.find((p) => p.id === id) : null
  const pid = product?.id

  useEffect(() => {
    if (pid) reset(pid)
  }, [pid, reset])

  return (
    <AnimatePresence>
      {product &&
        (isMobile ? (
          <Sheet key="sheet" product={product} onClose={closeProduct} actions={actions} height={height} />
        ) : (
          <Split key="split" product={product} onClose={closeProduct} actions={actions} />
        ))}
    </AnimatePresence>
  )
}
