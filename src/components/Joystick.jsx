import { useEffect, useRef, useState } from 'react'
import { usePlayerStore } from '../store/playerStore'
import { useCameraStore } from '../store/cameraStore'

/* Touch joystick, bottom-left above the navbar (safe-area aware). Shown on any touch-capable device.
   Own pointerId, so it works together with the canvas look-drag (two fingers).
   Dead zone 0.12 with rescale, run past 90% (back to walk under 80%). No React state per move. */
const SIZE = 112 // thumb pad, px
const KNOB = 48
const R = 38 // knob travel, px
const DEAD = 0.12
const RUN_ON = 0.9
const RUN_OFF = 0.8
const IDLE_OPACITY = 0.55

const useTouchCapable = () => {
  const read = () =>
    typeof window !== 'undefined' &&
    ((window.matchMedia?.('(any-pointer: coarse)').matches ?? false) || (navigator.maxTouchPoints || 0) > 0)
  const [v, setV] = useState(read)
  useEffect(() => {
    const mq = window.matchMedia?.('(any-pointer: coarse)')
    const on = () => setV(read())
    mq?.addEventListener?.('change', on)
    return () => mq?.removeEventListener?.('change', on)
  }, [])
  return v
}

export default function Joystick() {
  const touch = useTouchCapable()
  const mode = useCameraStore((s) => s.mode)
  const uiOpen = useCameraStore((s) => s.uiOpen)
  const intro = usePlayerStore((s) => s.intro)
  const base = useRef(null)
  const knob = useRef(null)
  const id = useRef(null)
  const running = useRef(false)

  const set = (x, y, run) => {
    const i = usePlayerStore.getState().input
    i.x = x
    i.y = y
    i.run = run
    if (knob.current) knob.current.style.transform = `translate3d(${x * R}px, ${-y * R}px, 0)`
  }
  const reset = () => {
    id.current = null
    running.current = false
    set(0, 0, false)
    if (base.current) base.current.style.opacity = IDLE_OPACITY
  }
  const move = (e) => {
    const r = base.current.getBoundingClientRect()
    let dx = (e.clientX - (r.left + r.width / 2)) / R
    let dy = -(e.clientY - (r.top + r.height / 2)) / R
    const raw = Math.hypot(dx, dy)
    const l = Math.min(raw, 1)
    if (raw > 1) { dx /= raw; dy /= raw }
    // dead zone + rescale: 0 below DEAD, then 0..1 over the rest of the travel
    const k = l < DEAD ? 0 : (l - DEAD) / (1 - DEAD) / l
    running.current = running.current ? l > RUN_OFF : l > RUN_ON
    set(dx * k, dy * k, running.current)
    // the knob follows the finger 1:1 (dead zone only affects the walk input)
    if (knob.current) knob.current.style.transform = `translate3d(${dx * R}px, ${-dy * R}px, 0)`
  }

  const active = touch && mode === 'store' && intro === 'done' && !uiOpen

  // reset on blur / tab hidden / mode change / panel open / unmount
  useEffect(() => {
    const out = () => reset()
    window.addEventListener('blur', out)
    document.addEventListener('visibilitychange', out)
    return () => {
      window.removeEventListener('blur', out)
      document.removeEventListener('visibilitychange', out)
      reset()
    }
  }, [])
  useEffect(() => { if (!active) reset() }, [active])

  if (!active) return null
  return (
    <div
      ref={base}
      className="fixed z-30 grid place-items-center rounded-full border border-white/70 bg-white/35 shadow-glass backdrop-blur-xl select-none"
      style={{
        width: SIZE,
        height: SIZE,
        left: 'max(env(safe-area-inset-left), 1rem)',
        bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 5.5rem)',
        touchAction: 'none',
        opacity: IDLE_OPACITY,
      }}
      onPointerDown={(e) => {
        if (id.current != null) return
        e.preventDefault()
        id.current = e.pointerId
        e.currentTarget.setPointerCapture?.(e.pointerId)
        e.currentTarget.style.opacity = 1
        move(e)
      }}
      onPointerMove={(e) => { if (id.current === e.pointerId) move(e) }}
      onPointerUp={(e) => { if (id.current === e.pointerId) reset() }}
      onPointerCancel={(e) => { if (id.current === e.pointerId) reset() }}
      onLostPointerCapture={(e) => { if (id.current === e.pointerId) reset() }}
      onContextMenu={(e) => e.preventDefault()}
      role="group"
      aria-label="Walk joystick. Drag to walk, push to the edge to run."
    >
      <div
        ref={knob}
        className="rounded-full bg-ink/80 shadow-soft"
        style={{ width: KNOB, height: KNOB, willChange: 'transform' }}
      />
    </div>
  )
}
