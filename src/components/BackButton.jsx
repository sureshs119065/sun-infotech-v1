import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'

// Top-left Back button. Also owns the Esc shortcut (product -> zone -> store).
export default function BackButton() {
  const mode = useCameraStore((s) => s.mode)
  const back = useCameraStore((s) => s.back)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (useCameraStore.getState().uiOpen) return // an open panel handles Esc itself
      back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back])

  return (
    <AnimatePresence>
      {mode !== 'store' && (
        <motion.button
          key="back"
          type="button"
          onClick={back}
          aria-label={mode === 'product' ? 'Back to zone' : 'Back to store'}
          className="fixed z-30 glass-pill tap gap-1 pl-3 pr-3 sm:pr-4 text-sm font-semibold text-ink"
          style={{
            top: 'max(env(safe-area-inset-top), 0.5rem)',
            left: 'max(env(safe-area-inset-left), 0.75rem)',
            height: 44,
          }}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.25 }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span className="hidden sm:inline">Back</span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
