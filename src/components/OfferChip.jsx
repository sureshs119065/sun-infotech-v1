import { useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import { useOfferStore } from '../store/offerStore'
import { activeOffers } from '../lib/offers'

// Floating "Offers (n)" pill at the top-left of the 3D store: the keyboard / screen-reader way to the offers
export default function OfferChip({ offers = [] }) {
  const n = useMemo(() => activeOffers(offers).length, [offers])
  const mode = useCameraStore((s) => s.mode)
  const open = useOfferStore((s) => s.open)
  const openList = useOfferStore((s) => s.openList)
  const show = n > 0 && mode === 'store' && !open

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="offer-chip"
          type="button"
          onClick={() => openList()}
          aria-label={`Open offers, ${n} live`}
          className="glass-pill fixed z-30 flex h-11 items-center gap-1.5 px-3 text-sm font-bold text-ink"
          style={{ top: 'max(env(safe-area-inset-top), 0.5rem)', left: 'max(env(safe-area-inset-left), 0.75rem)' }}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.25 }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z" />
            <circle cx="7.5" cy="7.5" r="1.3" />
          </svg>
          <span className="hidden sm:inline">Offers</span>
          <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-brand-dark px-1 text-[11px] font-bold leading-none text-white">{n}</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
