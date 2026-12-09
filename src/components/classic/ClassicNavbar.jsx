import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import InfoPanel from '../InfoPanel'

const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

const ICONS = {
  store: <Svg><path d="M3 10.5L12 4l9 6.5V20H3z" /><path d="M9.5 20v-6h5v6" /></Svg>,
  laptops: <Svg><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></Svg>,
  mobiles: <Svg><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></Svg>,
  accessories: <Svg><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="13" width="4" height="7" rx="1.5" /><rect x="17" y="13" width="4" height="7" rx="1.5" /></Svg>,
  services: <Svg><path d="M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2-.5-.5-2z" /></Svg>,
}

// Same floating bottom pill as the 3D store: Store, zone tabs, info, cart. Used on every screen size.
export default function ClassicNavbar({ tabs = [], cat, home, cartCount, settings, onHome, onPickCat, onCart }) {
  const [infoOpen, setInfoOpen] = useState(false)
  const infoBtn = useRef(null)
  const scroller = useRef(null)
  const wasOpen = useRef(false)
  const items = [{ id: 'store', label: 'Store' }, ...tabs.filter((t) => t.id !== 'all')]
  const active = home && cat === 'all' ? 'store' : cat === 'all' ? 'store' : cat

  useEffect(() => {
    const box = scroller.current
    const el = box?.querySelector(`[data-tab="${active}"]`)
    if (!box || !el) return
    box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [active])

  useEffect(() => {
    if (wasOpen.current && !infoOpen) infoBtn.current?.focus()
    wasOpen.current = infoOpen
  }, [infoOpen])

  const closeInfo = useCallback(() => setInfoOpen(false), [])

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)', paddingLeft: 'max(env(safe-area-inset-left), 0.5rem)', paddingRight: 'max(env(safe-area-inset-right), 0.5rem)' }}
    >
      <InfoPanel open={infoOpen} onClose={closeInfo} settings={settings} />
      <nav aria-label="Shop navigation" className="pointer-events-auto glass-pill flex max-w-full items-center p-1.5">
        <div ref={scroller} className="no-scrollbar relative flex min-w-0 snap-x snap-mandatory items-center gap-0.5 overflow-x-auto">
          {items.map((t) => {
            const on = t.id === active
            return (
              <button
                key={t.id}
                type="button"
                data-tab={t.id}
                onClick={() => (t.id === 'store' ? onHome() : onPickCat(t.id))}
                aria-current={on ? 'page' : undefined}
                className={`relative flex min-h-tap shrink-0 snap-center items-center gap-1.5 whitespace-nowrap rounded-pill px-3.5 text-[13px] font-semibold transition-colors ${on ? 'text-white' : 'text-ink/75'}`}
              >
                {on && (
                  <motion.span
                    layoutId="classic-nav-active"
                    className="absolute inset-0 rounded-pill bg-gradient-to-b from-[#2a2a2a] to-ink shadow-[0_6px_18px_-4px_rgba(17,17,17,0.55)] ring-1 ring-white/10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative flex items-center gap-1.5">{ICONS[t.id]}<span>{t.label}</span></span>
              </button>
            )
          })}
        </div>
        <span className="mx-1 h-6 w-px shrink-0 bg-ink/10" aria-hidden="true" />
        <button ref={infoBtn} type="button" onClick={() => setInfoOpen((o) => !o)} aria-label="Store information" aria-expanded={infoOpen} aria-controls="store-info-panel" className={`tap shrink-0 rounded-full ${infoOpen ? 'bg-ink text-white' : 'text-ink/75'}`}>
          <Svg><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.6v.01" /></Svg>
        </button>
        <button type="button" onClick={onCart} aria-label={cartCount ? `Cart, ${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Cart, empty'} className="tap relative shrink-0 rounded-full text-ink/75">
          <Svg><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2.5 3.5h3l2.4 11.2h10.2l2-8H6.4" /></Svg>
          {cartCount > 0 && <span className="absolute right-0 top-0.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-brand-dark px-1 text-xs font-bold leading-none text-white">{cartCount > 99 ? '99+' : cartCount}</span>}
        </button>
      </nav>
    </div>
  )
}
