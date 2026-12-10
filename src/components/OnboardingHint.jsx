import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useUiStore } from '../store/uiStore'
import { useCameraStore } from '../store/cameraStore'
import { requestLook } from './PointerLook'
import useViewport from '../hooks/useViewport'

// The 3 steps of the controls card (also shown, compact, in Settings)
export const CONTROL_STEPS = {
  touch: [
    { title: 'Drag to look', text: 'Drag on the right side of the screen. Pinch to zoom.' },
    { title: 'Joystick to walk', text: 'Use the left joystick. Push it to the edge to run.' },
    { title: 'Tap a product', text: 'Walk up to a zone, then tap a product to open it.' },
  ],
  desktop: [
    { title: 'Move to look', text: 'Click once, then move the mouse. Esc frees the cursor. Scroll to zoom.' },
    { title: 'WASD to walk', text: 'Arrow keys work too. Hold Shift to run.' },
    { title: 'Click a product', text: 'Aim the centre dot at a product or zone, then click or press E.' },
  ],
}

const ICONS = [
  <path key="a" d="M9 11V5.5a1.5 1.5 0 013 0V10m0-1.5a1.5 1.5 0 013 0V11m0-1a1.5 1.5 0 013 0v5a6 6 0 01-6 6h-1a6 6 0 01-5-2.7L4 15a1.5 1.5 0 012.3-1.8L9 15" />,
  <g key="b"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /></g>,
  <path key="c" d="M5 3l14 7-6 2-2 6z" />,
]

// First-run controls card: 3 short steps, skippable, shown once (remembered). Settings > "Controls help" brings it back.
export default function OnboardingHint({ show }) {
  const onboarded = useUiStore((s) => s.onboarded)
  const setOnboarded = useUiStore((s) => s.setOnboarded)
  const mode = useCameraStore((s) => s.mode)
  const { isCoarse, width, height } = useViewport()
  const landscape = width > height && height < 500 // phone on its side
  const [visible, setVisible] = useState(false)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (show && !onboarded && mode === 'store') {
      const t = setTimeout(() => { setStep(0); setVisible(true) }, 500)
      return () => clearTimeout(t)
    }
    setVisible(false)
  }, [show, onboarded, mode])

  const steps = isCoarse ? CONTROL_STEPS.touch : CONTROL_STEPS.desktop
  const cur = steps[step]
  const last = step === steps.length - 1
  const finish = () => { setOnboarded(true); requestLook() }
  const next = () => (last ? finish() : setStep((i) => i + 1))

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="hint"
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center"
          style={{
            // touch: top of the screen (joystick, navbar and customer stay free); mouse: above the navbar
            ...(isCoarse
              ? { top: `calc(max(env(safe-area-inset-top), 0.5rem) + ${landscape ? '3.5rem' : '8.5rem'})` }
              : { bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 4.9rem)' }),
            paddingLeft: 'max(env(safe-area-inset-left), 0.75rem)',
            paddingRight: 'max(env(safe-area-inset-right), 0.75rem)',
          }}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.3 }}
          role="region"
          aria-label={`Controls help, step ${step + 1} of ${steps.length}`}
        >
          <div className="glass pointer-events-auto w-full max-w-sm rounded-3xl p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-ink/70">STEP {step + 1} OF {steps.length}</p>
              <button type="button" onClick={finish} className="tap rounded-pill px-3 text-sm font-semibold text-ink/80 active:bg-ink/5">
                Skip
              </button>
            </div>
            <div className="mt-1 flex items-center gap-3" aria-live="polite">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-white" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICONS[step]}</svg>
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-extrabold leading-tight text-ink">{cur.title}</h2>
                <p className="text-sm leading-snug text-ink/80">{cur.text}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex gap-1.5 pl-1" aria-hidden="true">
                {steps.map((_, i) => (
                  <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-5 bg-ink' : 'w-2 bg-ink/25'}`} />
                ))}
              </div>
              <button type="button" onClick={next} className="tap rounded-pill bg-ink px-5 text-sm font-semibold text-white">
                {last ? 'Got it' : 'Next'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
