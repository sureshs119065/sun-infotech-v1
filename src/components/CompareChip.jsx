import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import { useCompareStore, MAX_COMPARE } from '../store/compareStore'

// Floating "Compare (n)" pill above the navbar while the list is not empty (the overlay has its own controls)
export default function CompareChip() {
  const n = useCompareStore((s) => s.ids.length)
  const open = useCompareStore((s) => s.open)
  const openPanel = useCompareStore((s) => s.openPanel)
  const mode = useCameraStore((s) => s.mode)
  const show = n > 0 && !open && mode !== 'product'

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="compare-chip"
          type="button"
          onClick={openPanel}
          aria-label={`Open comparison, ${n} of ${MAX_COMPARE} products`}
          className="fixed z-30 right-3 glass-pill min-h-tap px-4 flex items-center gap-2 text-sm font-semibold text-ink"
          style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 8.9rem)', right: 'max(env(safe-area-inset-right), 0.75rem)' }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 4v16M16 4v16M3 8h5M16 8h5M3 16h5M16 16h5" />
          </svg>
          Compare
          <span className="min-w-[20px] h-5 px-1 grid place-items-center rounded-full bg-brand-dark text-white text-[11px] font-bold">{n}</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
