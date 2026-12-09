import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'

const KEY = 'technest-announcement-dismissed'

// settings.announcement under the header. Store view only, dismissable per message.
export default function AnnouncementBanner({ text }) {
  const mode = useCameraStore((s) => s.mode)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(KEY) === text)
    } catch {
      setDismissed(false)
    }
  }, [text])

  const close = () => {
    setDismissed(true)
    try { sessionStorage.setItem(KEY, text) } catch { /* private mode */ }
  }

  const show = Boolean(text && text.trim()) && !dismissed && mode === 'store'

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="announce"
          className="fixed left-1/2 z-20"
          style={{ top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 3.3rem)', x: '-50%', maxWidth: 'calc(100vw - 1.5rem)' }}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3 }}
          role="status"
        >
          <div className="glass-pill flex items-center gap-1 pl-4 pr-1 min-h-[40px]">
            <p className="text-xs font-semibold text-ink leading-tight py-1.5">{text}</p>
            <button type="button" onClick={close} aria-label="Dismiss announcement" className="tap shrink-0 rounded-full text-ink/70">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
