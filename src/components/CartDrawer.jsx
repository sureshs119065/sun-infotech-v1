import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { useCartStore } from '../store/cartStore'
import { useCameraStore } from '../store/cameraStore'
import { resolveCart } from '../lib/cart'
import { formatPrice } from '../lib/format'
import { buildCartMessage, openWhatsApp, getWhatsAppNumber } from '../lib/whatsapp'
import { toast } from '../store/toastStore'
import useViewport from '../hooks/useViewport'

/* Cart drawer (6A) + "Order on WhatsApp" (6B). Mobile: bottom sheet with drag handle. Desktop: side card.
   No tax, no payment line: the owner confirms the order inside WhatsApp. Prices and stock stay live. */

const Icon = ({ d, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

function Line({ l, onQty, onRemove }) {
  const bad = l.status !== 'ok'
  const meta = [l.variantLabel, l.colorway].filter(Boolean).join(' · ')
  return (
    <li className={`rounded-2xl p-3 ${bad ? 'bg-ink/[0.04]' : 'bg-offwhite'}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className={`font-semibold leading-snug ${bad ? 'text-ink/70' : 'text-ink'}`}>{l.name}</p>
          {meta && <p className="text-xs text-ink/70 mt-0.5">{meta}</p>}
          {bad ? (
            <p className="text-xs font-semibold text-wood-dark mt-1" role="status">
              {l.status === 'gone' ? 'No longer available' : 'Out of stock'} · not included in the order
            </p>
          ) : (
            <p className="text-sm text-ink/70 mt-0.5 tabular-nums">{formatPrice(l.unit)}{l.qty > 1 ? ' each' : ''}</p>
          )}
          {l.trimmed && <p className="text-xs font-semibold text-wood-dark mt-1">Only {l.max} left, quantity adjusted</p>}
        </div>
        <button type="button" onClick={() => onRemove(l.key)} aria-label={`Remove ${l.name} from cart`} className="tap -mt-1 -mr-1 rounded-full text-ink/70 active:bg-ink/10">
          <Icon d="M6 6l12 12M18 6L6 18" size={18} />
        </button>
      </div>
      {!bad && (
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="flex items-center rounded-pill border border-ink/15 bg-white" role="group" aria-label={`Quantity for ${l.name}`}>
            <button type="button" disabled={l.qty <= 1} onClick={() => onQty(l, l.qty - 1)} aria-label="Decrease quantity" className="tap rounded-full text-xl font-semibold disabled:opacity-30">−</button>
            <output className="min-w-[2rem] text-center font-bold tabular-nums" aria-live="polite">{l.qty}</output>
            <button type="button" disabled={l.qty >= l.max} onClick={() => onQty(l, l.qty + 1)} aria-label="Increase quantity" className="tap rounded-full text-xl font-semibold disabled:opacity-30">+</button>
          </div>
          <p className="font-extrabold text-ink tabular-nums">{formatPrice(l.total)}</p>
        </div>
      )}
    </li>
  )
}

function Body({ cart, onClose, settings, products, sheetHandle }) {
  const ordered = useCartStore((s) => s.ordered)
  const markOrdered = useCartStore((s) => s.markOrdered)
  const setQty = useCartStore((s) => s.setQty)
  const remove = useCartStore((s) => s.remove)
  const removeMany = useCartStore((s) => s.removeMany)
  const clear = useCartStore((s) => s.clear)
  const { lines, orderable, blocked, subtotal, mrpTotal, discount, itemCount, trimmed } = cart
  const [error, setError] = useState('')
  const noNumber = !getWhatsAppNumber(settings)

  const message = () =>
    buildCartMessage({
      items: orderable.map((l) => ({ id: l.id, name: l.name, variantLabel: l.variantLabel, colorway: l.colorway, unitPrice: l.unit, qty: l.qty })),
      settings,
    })

  const send = (again = false) => {
    if (!orderable.length) return
    const res = openWhatsApp(message(), settings)
    if (!res.ok) {
      setError(res.error)
      toast.error(`${res.error}. Please call the store instead.`)
      return
    }
    setError('')
    markOrdered()
    if (!again) toast.success('Message opened in WhatsApp')
  }

  const onClear = () => {
    clear()
    toast.info('Cart cleared')
  }

  const onRemove = (key) => {
    const l = lines.find((x) => x.key === key)
    remove(key)
    toast.info(`Removed ${l?.name || 'item'}`)
  }

  return (
    <>
      {sheetHandle}
      <header className="shrink-0 flex items-center justify-between gap-3 px-5 pt-2 pb-3">
        <h2 id="cart-title" className="font-display text-2xl font-extrabold text-ink">
          Your cart{lines.length ? <span className="text-ink/70"> ({lines.reduce((n, l) => n + l.qty, 0)})</span> : null}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close cart" className="tap rounded-full bg-ink/5 text-ink active:bg-ink/10">
          <Icon d="M6 6l12 12M18 6L6 18" />
        </button>
      </header>

      {lines.length === 0 ? (
        <div className="flex-1 min-h-[14rem] grid place-items-center px-8 pb-10 text-center">
          <div>
            <div className="mx-auto w-16 h-16 rounded-full bg-offwhite grid place-items-center text-ink/70">
              <Icon d="M2.5 3.5h3l2.4 11.2h10.2l2-8H6.4M9 20h.01M18 20h.01" size={28} />
            </div>
            <p className="mt-4 font-display text-xl font-extrabold text-ink">Your cart is empty</p>
            <p className="mt-1 text-sm text-ink/70">Pick something and tap Add to Cart.</p>
            <button type="button" onClick={onClose} className="mt-5 min-h-[48px] rounded-pill bg-ink px-6 text-sm font-bold text-white active:bg-ink/85">
              Keep browsing
            </button>
          </div>
        </div>
      ) : (
        <>
          {(blocked.length > 0 || trimmed.length > 0) && (
            <p className="mx-5 mb-2 shrink-0 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900" role="status">
              Stock changed since you added these items.{' '}
              {trimmed.length > 0 && `${trimmed.length} ${trimmed.length === 1 ? 'item was' : 'items were'} adjusted to what is left. `}
              {blocked.length > 0 && `${blocked.length} ${blocked.length === 1 ? 'item is' : 'items are'} unavailable and not in the order.`}
            </p>
          )}
          <ul className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pb-3 space-y-2.5" aria-label="Cart items">
            {lines.map((l) => (
              <Line key={l.key} l={l} onQty={(x, q) => setQty(x.key, q, x.max)} onRemove={onRemove} />
            ))}
            {orderable.length > 0 && (
              <li className="list-none rounded-xl border border-shop-line bg-white p-3 text-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Price details ({itemCount} {itemCount === 1 ? 'item' : 'items'})</h3>
                <dl className="mt-2 space-y-1.5 tabular-nums">
                  <div className="flex justify-between"><dt>Items total</dt><dd>{formatPrice(mrpTotal)}</dd></div>
                  {discount > 0 && <div className="flex justify-between"><dt>Discount</dt><dd className="font-semibold text-brand-dark">− {formatPrice(discount)}</dd></div>}
                  <div className="flex justify-between border-t border-dashed border-shop-line pt-2 text-base font-extrabold"><dt>Total</dt><dd>{formatPrice(subtotal)}</dd></div>
                </dl>
                {discount > 0 && <p className="mt-2 text-xs font-semibold text-brand-dark">You save {formatPrice(discount)} on this order</p>}
              </li>
            )}
            {blocked.length > 0 && (
              <li className="list-none">
                <button type="button" onClick={() => removeMany(blocked.map((b) => b.key))} className="min-h-tap w-full rounded-pill border border-ink/15 text-sm font-semibold text-ink active:bg-ink/5">
                  Remove unavailable items
                </button>
              </li>
            )}
          </ul>

          {/* Thumb zone: total + the one-tap WhatsApp action */}
          <footer className="shrink-0 border-t border-ink/5 bg-white px-5 pt-3 space-y-2.5" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)' }}>
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-ink/70">Total</span>
              <span className="text-2xl font-extrabold text-ink tabular-nums">{formatPrice(subtotal)}</span>
            </div>

            {ordered ? (
              <div className="space-y-2" role="status">
                <p className="flex items-center justify-center gap-2 text-sm font-semibold text-brand-dark">
                  <span className="w-5 h-5 rounded-full bg-brand-dark text-white grid place-items-center text-[11px]" aria-hidden="true">✓</span>
                  Message opened in WhatsApp
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => send(true)} className="min-h-[52px] rounded-pill border-2 border-brand bg-white px-2 text-[13px] xs:text-sm font-bold text-brand-dark active:bg-brand/10">
                    Open WhatsApp again
                  </button>
                  <button type="button" onClick={onClear} className="min-h-[52px] rounded-pill bg-ink px-2 text-[13px] xs:text-sm font-bold text-white active:bg-ink/85">
                    Clear cart
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => send(false)}
                  disabled={!orderable.length || noNumber}
                  className="min-h-[52px] w-full rounded-pill bg-brand-dark px-4 text-base font-bold text-white active:bg-brand-dark/90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Order on WhatsApp
                </button>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-ink/70">Pick up at store · confirm on WhatsApp</p>
                  <button type="button" onClick={onClear} className="min-h-tap px-2 text-xs font-semibold text-ink/70 underline-offset-2 hover:underline">
                    Clear cart
                  </button>
                </div>
              </>
            )}

            {(error || noNumber) && (
              <p role="alert" className="text-sm text-ink/70">
                {error || 'WhatsApp number is not set'}. Please call the store to order.
              </p>
            )}
          </footer>
        </>
      )}
    </>
  )
}

export default function CartDrawer({ products = [], settings }) {
  const open = useCartStore((s) => s.drawerOpen)
  const close = useCartStore((s) => s.closeDrawer)
  const items = useCartStore((s) => s.items)
  const setUiOpen = useCameraStore((s) => s.setUiOpen)
  const { isMobile } = useViewport()
  const cart = useMemo(() => resolveCart(items, products), [items, products])
  const ref = useRef(null)
  const lastFocus = useRef(null)
  const drag = useDragControls()

  // While open: Esc closes only the drawer, focus moves in and returns to the opener
  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    setUiOpen(true)
    ref.current?.focus()
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      setUiOpen(false)
      lastFocus.current?.focus?.()
    }
  }, [open, close, setUiOpen])

  const handle = isMobile ? (
    <div
      className="shrink-0 grid place-items-center h-8 cursor-grab"
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => drag.start(e)}
      aria-hidden="true"
    >
      <span className="w-10 h-1.5 rounded-full bg-ink/20" />
    </div>
  ) : (
    <div className="h-3 shrink-0" />
  )

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="cart-bg"
            className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={close}
            aria-hidden="true"
          />
          <motion.aside
            key="cart-panel"
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            className={`fixed z-[61] bg-white shadow-glass outline-none flex flex-col ${
              isMobile
                ? 'inset-x-0 bottom-0 rounded-t-[28px] max-h-[88dvh]'
                : 'right-4 top-4 bottom-4 w-[26rem] rounded-[28px] overflow-hidden'
            }`}
            initial={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
            animate={isMobile ? { y: 0 } : { x: 0, opacity: 1 }}
            exit={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            drag={isMobile ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => (info.offset.y > 120 || info.velocity.y > 500) && close()}
          >
            <Body cart={cart} onClose={close} settings={settings} products={products} sheetHandle={handle} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
