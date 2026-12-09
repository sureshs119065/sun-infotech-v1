import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import { useCarouselStore, CAROUSEL_ZONES } from '../store/carouselStore'
import { formatPrice, productTitle, stockState } from '../lib/format'
import { priceInfo } from '../lib/offers'

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
)

const STOCK = {
  out: { text: 'Out of stock', cls: 'bg-ink/10 text-ink/70' },
  low: { text: 'Low stock', cls: 'bg-wood/20 text-wood-dark' },
  in: { text: 'In stock', cls: 'bg-brand/15 text-brand-dark' },
}

/* Centered name below the focused item, in screen space so it stays readable at 360px.
   [ < ]  Apple MacBook Air 13 M3, 16GB / 512GB  [ > ]   (the middle is a button: tap again to open)
   Prices and stock follow realtime updates because `products` is the live list. */
export default function FocusLabel({ products }) {
  const mode = useCameraStore((s) => s.mode)
  const arrived = useCameraStore((s) => s.arrived)
  const focus = useCarouselStore((s) => s.focus)
  const actions = useCarouselStore((s) => s.actions)

  const zone = CAROUSEL_ZONES.includes(mode) ? mode : null
  const p = zone ? products.find((x) => x.id === focus[zone]) : null
  const a = zone ? actions[zone] : null
  const stock = p ? STOCK[stockState(p)] : null

  return (
    <AnimatePresence>
      {p && a && arrived && (
        <motion.div
          key="focus-label"
          className="fixed inset-x-0 z-30 flex justify-center px-3 pointer-events-none"
          style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 4.6rem)' }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.25 }}
          role="group"
          aria-label="Product carousel"
        >
          <div className="pointer-events-auto glass-pill flex items-center gap-1 p-1 w-full max-w-[26rem]">
            <button type="button" onClick={() => a.go('left')} aria-label="Previous product" className="tap shrink-0 rounded-full text-ink/75 active:bg-ink/10">
              <Chevron dir="left" />
            </button>

            <button
              type="button"
              onClick={() => a.open()}
              aria-label={`Open ${productTitle(p)}`}
              className="min-w-0 flex-1 min-h-tap px-2 flex items-center gap-2.5 text-center rounded-pill transition-colors hover:bg-ink/5 active:bg-ink/10"
            >
              {p.images?.[0] && (
                <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-ink/10">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.img
                      key={p.images[0]}
                      src={p.images[0]}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                      initial={{ opacity: 0, scale: 1.12 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      draggable={false}
                    />
                  </AnimatePresence>
                </span>
              )}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={p.id}
                  className="block min-w-0 flex-1"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  aria-live="polite"
                >
                  <span className="block text-[13px] xs:text-sm font-semibold leading-tight text-ink line-clamp-2">{productTitle(p)}</span>
                  <span className="mt-0.5 flex items-center justify-center gap-2 text-xs">
                    <span className="font-bold text-ink">{formatPrice(priceInfo(p).sale)}</span>
                    {priceInfo(p).on && <span className="font-semibold text-ink/50 line-through">{formatPrice(p.price)}</span>}
                    <span className={`rounded-pill px-2 py-0.5 font-semibold leading-none ${stock.cls}`}>{stock.text}</span>
                  </span>
                </motion.span>
              </AnimatePresence>
            </button>

            <button type="button" onClick={() => a.go('right')} aria-label="Next product" className="tap shrink-0 rounded-full text-ink/75 active:bg-ink/10">
              <Chevron dir="right" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
