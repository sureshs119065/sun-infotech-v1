import { AnimatePresence, motion } from 'framer-motion'
import { useCameraStore, ZONE_NAMES } from '../store/cameraStore'
import { usePlayerStore } from '../store/playerStore'
import { ZONE_DEFAULTS } from '../scenes/roomConfig'
import useViewport from '../hooks/useViewport'

// "Tap to enter" (touch) / "Press E" (keyboard) chip: shown when the customer stands still at a zone (playerStore.nearZone).
// Bottom-right above the navbar, so it never sits on the joystick (bottom-left) or the character.
function EnterChip({ labels }) {
  const near = usePlayerStore((s) => s.nearZone)
  const intro = usePlayerStore((s) => s.intro)
  const mode = useCameraStore((s) => s.mode)
  const uiOpen = useCameraStore((s) => s.uiOpen)
  const { isCoarse } = useViewport()
  const show = !!near && mode === 'store' && intro === 'done' && !uiOpen

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="enter-chip"
          type="button"
          onClick={() => usePlayerStore.getState().enterZone(near)}
          aria-label={`Enter ${labels[near] || near}`}
          className="glass-pill fixed z-30 flex min-h-[44px] min-w-[44px] items-center gap-2 px-4 text-sm font-bold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark"
          style={{
            right: 'max(env(safe-area-inset-right), 0.75rem)',
            bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 5.5rem)',
          }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
        >
          {isCoarse ? (
            'Tap to enter'
          ) : (
            <>
              Press <kbd className="grid h-6 min-w-[1.5rem] place-items-center rounded-md bg-ink px-1.5 text-xs font-extrabold text-white">E</kbd>
            </>
          )}
        </motion.button>
      )}
    </AnimatePresence>
  )
}

// Zone name that fades in once the camera has arrived in a zone.
export default function ZoneLabel({ settings }) {
  const mode = useCameraStore((s) => s.mode)
  const arrived = useCameraStore((s) => s.arrived)
  const show = ZONE_NAMES.includes(mode) && arrived
  const labels = { ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }

  return (
    <>
      <AnimatePresence>
        {show && (
          <motion.div
            key={mode}
            className="fixed left-1/2 z-20 pointer-events-none"
            style={{ top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 3.3rem)', x: '-50%', maxWidth: 'calc(100vw - 1.5rem - env(safe-area-inset-left) - env(safe-area-inset-right))' }}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            role="status"
          >
            <p className="glass-pill truncate px-4 py-1.5 text-center font-display text-base font-bold tracking-[0.1em] text-ink xs:text-lg xs:tracking-[0.14em]">
              {labels[mode]}
            </p>
            <p className="mt-1.5 hidden text-center text-xs font-semibold tracking-wide text-ink/70 [@media(hover:hover)]:block">
              Drag to look around · Scroll to browse
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      <EnterChip labels={labels} />
    </>
  )
}
