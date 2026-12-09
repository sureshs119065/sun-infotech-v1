import { AnimatePresence, motion } from 'framer-motion'
import { useToastStore } from '../store/toastStore'

const TONE = { success: 'bg-brand-dark text-white', error: 'bg-ink text-white', info: 'bg-ink text-white' }
const ICON = { success: '✓', error: '!', info: 'i' }

// Toasts float above the navbar, never block taps outside themselves.
export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  return (
    <div
      className="fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-3 pointer-events-none"
      style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 4.75rem)' }}
      role="status"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            layout
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto max-w-[min(26rem,100%)] min-h-[44px] rounded-pill pl-3 pr-4 py-2 flex items-center gap-2 text-sm font-semibold shadow-glass ${TONE[t.type] || TONE.info}`}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2 }}
          >
            <span className="w-5 h-5 shrink-0 grid place-items-center rounded-full bg-white/20 text-[11px] font-bold" aria-hidden="true">{ICON[t.type] || 'i'}</span>
            <span className="text-left leading-snug">{t.message}</span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
