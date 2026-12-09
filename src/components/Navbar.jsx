import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import { useCartStore, selectCartCount } from '../store/cartStore'
import { ZONE_DEFAULTS } from '../scenes/roomConfig'
import { useServiceStore } from '../store/serviceStore'
import InfoPanel from './InfoPanel'
import { usePlayerStore } from '../store/playerStore'
import { ENTRANCE } from '../scenes/roomConfig'
import useViewport from '../hooks/useViewport'

const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  { id: 'store', label: 'Store', icon: <Svg><path d="M3 10.5L12 4l9 6.5V20H3z" /><path d="M9.5 20v-6h5v6" /></Svg> },
  { id: 'laptops', label: 'Laptops', icon: <Svg><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></Svg> },
  { id: 'mobiles', label: 'Mobiles', icon: <Svg><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></Svg> },
  { id: 'accessories', label: 'Accessories', icon: <Svg><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="13" width="4" height="7" rx="1.5" /><rect x="17" y="13" width="4" height="7" rx="1.5" /></Svg> },
  { id: 'services', label: 'Services', icon: <Svg><path d="M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2-.5-.5-2z" /></Svg> },
]

// Bottom floating glass pill. Tabs scroll sideways (snap) on narrow phones; info + cart stay pinned.
export default function Navbar({ settings }) {
  const mode = useCameraStore((s) => s.mode)
  const activeZone = useCameraStore((s) => s.activeZone)
  const goStore = useCameraStore((s) => s.goStore)
  const goZone = useCameraStore((s) => s.goZone)
  const cartCount = useCartStore(selectCartCount)
  const openDrawer = useCartStore((s) => s.openDrawer)

  const { width, height } = useViewport()
  const rail = width > height && height < 500 // phone on its side: vertical icon rail on the right
  const [infoOpen, setInfoOpen] = useState(false)
  const infoBtn = useRef(null)
  const scroller = useRef(null)
  const wasOpen = useRef(false)

  const visible = { ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }
  const tabs = TABS.filter((t) => t.id === 'store' || visible[t.id] !== false)
  const active = mode === 'product' ? activeZone || 'store' : mode

  // Keep the active tab centred inside the scroller
  useEffect(() => {
    const box = scroller.current
    const el = box?.querySelector(`[data-tab="${active}"]`)
    if (!box || !el) return
    if (rail) box.scrollTo({ top: el.offsetTop - (box.clientHeight - el.offsetHeight) / 2, behavior: 'smooth' })
    else box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [active, rail])

  // Return focus to the (i) button after the panel closes
  useEffect(() => {
    if (wasOpen.current && !infoOpen) infoBtn.current?.focus()
    wasOpen.current = infoOpen
  }, [infoOpen])

  const closeInfo = useCallback(() => setInfoOpen(false), [])
  const pick = (id) => {
    const ps = usePlayerStore.getState()
    if (mode !== 'store') goStore() // step out of the current zone, then the customer walks
    if (id === 'store') ps.walkToPoint(ENTRANCE.x, ENTRANCE.z, ENTRANCE.heading)
    else ps.walkToZone(id) // enters the zone (and opens the Service Desk panel) on arrival
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 pointer-events-none"
      style={{
        paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)',
        paddingLeft: 'max(env(safe-area-inset-left), 0.5rem)',
        paddingRight: 'max(env(safe-area-inset-right), 0.5rem)',
      }}
    >
      <InfoPanel open={infoOpen} onClose={closeInfo} settings={settings} />

      <nav
        id="showroom-nav"
        aria-label="Showroom navigation"
        className={`pointer-events-auto glass-pill flex items-center p-1.5 max-w-full ${rail ? 'fixed top-1/2 -translate-y-1/2 flex-col max-h-[92dvh]' : ''}`}
        style={rail ? { right: 'max(env(safe-area-inset-right), 0.5rem)' } : undefined}
      >
        <div
          ref={scroller}
          className={`relative flex items-center gap-0.5 min-w-0 no-scrollbar ${rail ? 'flex-col min-h-0 overflow-y-auto' : 'overflow-x-auto snap-x snap-mandatory'}`}
        >
          {tabs.map((t) => {
            const on = t.id === active
            return (
              <button
                key={t.id}
                type="button"
                data-tab={t.id}
                onClick={() => pick(t.id)}
                aria-current={on ? 'page' : undefined}
                aria-label={rail ? t.label : undefined}
                className={`relative snap-center shrink-0 min-h-tap rounded-pill flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${rail ? 'min-w-tap justify-center px-2' : 'px-3.5'} ${
                  on ? 'text-white' : 'text-ink/75'
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-pill bg-gradient-to-b from-[#2a2a2a] to-ink shadow-[0_6px_18px_-4px_rgba(17,17,17,0.55)] ring-1 ring-white/10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {t.icon}
                  {!rail && <span>{t.label}</span>}
                </span>
              </button>
            )
          })}
        </div>

        <span className={`shrink-0 bg-ink/10 ${rail ? 'my-1 h-px w-6' : 'mx-1 h-6 w-px'}`} aria-hidden="true" />

        <button
          ref={infoBtn}
          type="button"
          onClick={() => setInfoOpen((o) => !o)}
          aria-label="Store information"
          aria-expanded={infoOpen}
          aria-controls="store-info-panel"
          className={`tap shrink-0 rounded-full ${infoOpen ? 'bg-ink text-white' : 'text-ink/75'}`}
        >
          <Svg><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><path d="M12 7.6v.01" /></Svg>
        </button>

        <button
          type="button"
          onClick={openDrawer}
          aria-label={cartCount ? `Cart, ${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Cart, empty'}
          className="tap relative shrink-0 rounded-full text-ink/75"
        >
          <Svg><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2.5 3.5h3l2.4 11.2h10.2l2-8H6.4" /></Svg>
          {cartCount > 0 && (
            <span className="absolute top-0.5 right-0 min-w-[20px] h-5 px-1 grid place-items-center rounded-full bg-brand-dark text-white text-xs font-bold leading-none">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </button>
      </nav>
    </div>
  )
}
