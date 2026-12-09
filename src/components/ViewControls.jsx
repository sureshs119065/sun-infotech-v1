import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { usePlayerStore } from '../store/playerStore'
import { useCameraStore } from '../store/cameraStore'

/* View switch (Top / 3rd / 1st, key V) under the settings gear, and the "Skip intro" pill. */
const VIEWS = [
  { id: 'top', label: 'Top', key: 'Top view' },
  { id: 'third', label: '3rd', key: 'Third person' },
  { id: 'first', label: '1st', key: 'First person' },
]
const isTyping = (t) => t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.isContentEditable)

export default function ViewControls() {
  const viewMode = usePlayerStore((s) => s.viewMode)
  const intro = usePlayerStore((s) => s.intro)
  const setViewMode = usePlayerStore((s) => s.setViewMode)
  const mode = useCameraStore((s) => s.mode)

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      const ps = usePlayerStore.getState()
      const cs = useCameraStore.getState()
      if (e.key === 'Escape' && ps.intro === 'playing') return ps.finishIntro()
      if ((e.key === 'v' || e.key === 'V') && !e.repeat && cs.mode === 'store' && !cs.uiOpen && ps.intro === 'done') ps.cycleView()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const show = mode === 'store' && intro === 'done'

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            key="views"
            className="fixed z-30"
            style={{ top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 6.3rem)', right: 'max(env(safe-area-inset-right), 0.75rem)' }}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            role="group"
            aria-label="Camera view (key V)"
          >
            <div className="glass-pill flex items-center gap-0.5 p-1">
              {VIEWS.map((v) => {
                const on = v.id === viewMode
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    aria-pressed={on}
                    aria-label={v.key}
                    title={`${v.key} (V)`}
                    className={`relative min-h-[44px] min-w-[44px] rounded-pill px-3 text-xs font-bold tracking-wide ${on ? 'text-white' : 'text-ink/70'}`}
                  >
                    {on && <motion.span layoutId="view-active" className="absolute inset-0 rounded-pill bg-ink" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <span className="relative">{v.label}</span>
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {intro === 'playing' && (
          <motion.button
            key="skip"
            type="button"
            onClick={() => usePlayerStore.getState().finishIntro()}
            className="glass-pill fixed left-1/2 z-40 min-h-tap px-5 text-sm font-semibold text-ink"
            style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 5rem)', x: '-50%' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.4, duration: 0.3 }}
          >
            Skip intro
          </motion.button>
        )}
      </AnimatePresence>
    </>
  )
}
