import { useEffect, useState } from 'react'
import { useCameraStore } from '../store/cameraStore'
import { usePlayerStore, dragState } from '../store/playerStore'
import { useUiStore } from '../store/uiStore'
import { prefersReducedMotion } from '../lib/motion'
import { useOfferStore } from '../store/offerStore'

const SPEED = 0.0023 // radians per mouse count at 1x
const desktop = () => window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false
const canvas = () => document.querySelector('[data-tn-store] canvas')
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

const allowed = () => {
  const cs = useCameraStore.getState()
  const ps = usePlayerStore.getState()
  return desktop() && useUiStore.getState().lookMode === 'lock' && cs.mode === 'store' && !cs.uiOpen && !useOfferStore.getState().open && ps.viewMode !== 'top'
}

// Must be called from a click / key press. If the browser refuses, drag-to-look keeps working.
export function requestLook() {
  const el = canvas()
  if (!el?.requestPointerLock || document.pointerLockElement || !allowed()) return
  const plain = () => {
    try { el.requestPointerLock()?.catch?.(() => {}) } catch { /* blocked */ }
  }
  try { el.requestPointerLock({ unadjustedMovement: true })?.catch?.(plain) } catch { plain() }
}

export default function PointerLook() {
  const [locked, setLocked] = useState(false)
  const lookMode = useUiStore((s) => s.lookMode)
  const onboarded = useUiStore((s) => s.onboarded)
  const offersOpen = useOfferStore((s) => s.open)
  const inStore = useCameraStore((s) => s.mode === 'store' && !s.uiOpen)
  const ready = usePlayerStore((s) => s.intro === 'done' && s.viewMode !== 'top')

  useEffect(() => {
    let was = false
    const release = () => { if (document.pointerLockElement) document.exitPointerLock() }
    const check = () => { if (!allowed()) release() }
    const change = () => {
      const on = !!document.pointerLockElement && document.pointerLockElement === canvas()
      if (on && !allowed()) return release() // a panel opened while the request was pending
      if (on) dragState.until = Infinity // the frozen cursor position must not click anything
      else if (was) dragState.until = performance.now() + 150
      was = on
      setLocked(on)
    }
    const move = (e) => {
      if (!was || Math.abs(e.movementX) > 200 || Math.abs(e.movementY) > 200) return // Chromium jump glitch
      const { cam: c, viewMode } = usePlayerStore.getState()
      const { invertLook, lookSens } = useUiStore.getState()
      const k = SPEED * lookSens * (invertLook ? -1 : 1) * (prefersReducedMotion() ? 0.6 : 1)
      const first = viewMode === 'first'
      c.yaw = c.ty = c.ty - e.movementX * k
      c.pitch = c.tp = clamp(c.tp - e.movementY * k, first ? -0.6 : -0.65, first ? 0.6 : 0.35)
    }
    const down = (e) => {
      if (document.pointerLockElement || e.pointerType !== 'mouse' || e.button !== 0 || e.target !== canvas()) return
      if (!useUiStore.getState().onboarded || usePlayerStore.getState().intro !== 'done' || !allowed()) return
      dragState.until = performance.now() + 400 // the click that locks is not a product click
      requestLook()
    }
    document.addEventListener('pointerlockchange', change)
    document.addEventListener('mousemove', move)
    document.addEventListener('pointerdown', down, true)
    window.addEventListener('blur', release)
    const unsubs = [useCameraStore, usePlayerStore, useUiStore, useOfferStore].map((s) => s.subscribe(check))
    return () => {
      release()
      if (was) dragState.until = 0
      document.removeEventListener('pointerlockchange', change)
      document.removeEventListener('mousemove', move)
      document.removeEventListener('pointerdown', down, true)
      window.removeEventListener('blur', release)
      unsubs.forEach((u) => u())
    }
  }, [])

  if (locked || !onboarded || !inStore || offersOpen || !ready || lookMode !== 'lock' || !desktop()) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 z-20 flex justify-center" style={{ bottom: 'calc(max(env(safe-area-inset-bottom), 0.75rem) + 4.9rem)' }}>
      <p className="glass-pill px-4 py-2 text-sm font-semibold text-ink">Click to look around · Esc for cursor</p>
    </div>
  )
}
