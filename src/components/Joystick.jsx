import { useEffect, useRef, useState } from 'react'
import { usePlayerStore, touchCfg, dragState } from '../store/playerStore'
import { useCameraStore } from '../store/cameraStore'
import { useUiStore } from '../store/uiStore'
import useViewport from '../hooks/useViewport'
import { DRAG_THRESHOLD } from '../scenes/roomConfig'
import { tap } from '../lib/haptics'

/* Touch joystick. The move zone is one half of the canvas (left for right-handed, right for left-handed).
   floating : the base appears under the thumb and follows it past the radius; it disappears on release.
   fixed    : the base stays at a saved spot (Edit controls moves it); a touch must start on it.
   Optional hold-to-run button on the look side. Size S/M/L (80 / 112 / 160 px, x0.8 in short landscape), opacity,
   fades to 35% after 2 s idle (fixed base and run button). Hidden while a panel is open.
   One pointerId per finger, no React state per move (refs + style only). Touch / pen only, never the mouse.
   Dead zone 0.12 with rescale, run past 90% (back to walk under 80%), a short haptic tick when run starts. */
const SIZES = { S: 80, M: 112, L: 160 }
const RUN_SIZE = 64
const DEAD = 0.12
const RUN_ON = 0.9
const RUN_OFF = 0.8
const SHOW_PX = 6 // floating: the base appears once the thumb moved this far (a plain tap on a product shows nothing) ...
const SHOW_MS = 120 // ... or after this long
const IDLE_FADE = 0.35
const IDLE_MS = 2000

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

const cl = (v, a, b) => Math.min(b, Math.max(a, v))

export default function Joystick() {
  const touch = useTouchCapable()
  const { width, height } = useViewport()
  const mode = useCameraStore((s) => s.mode)
  const uiOpen = useCameraStore((s) => s.uiOpen)
  const intro = usePlayerStore((s) => s.intro)
  const joySize = useUiStore((s) => s.joySize)
  const joyOpacity = useUiStore((s) => s.joyOpacity)
  const handed = useUiStore((s) => s.handed)
  const joyMode = useUiStore((s) => s.joyMode)
  const joyPos = useUiStore((s) => s.joyPos)
  const runPos = useUiStore((s) => s.runPos)
  const runButton = useUiStore((s) => s.runButton)
  const editControls = useUiStore((s) => s.editControls)

  const moveLeft = handed !== 'left'
  const landscape = width > height && height < 500
  const size = Math.round(SIZES[joySize] * (landscape ? 0.8 : 1))
  const runSize = Math.round(RUN_SIZE * (landscape ? 0.85 : 1))
  const fixed = joyMode === 'fixed'
  const active = touch && mode === 'store' && intro === 'done' && !uiOpen
  const editing = active && editControls

  const floatEl = useRef(null)
  const floatKnob = useRef(null)
  const fixedEl = useRef(null)
  const fixedKnob = useRef(null)
  const runEl = useRef(null)
  const s = useRef({ id: null, cx: 0, cy: 0, sx: 0, sy: 0, running: false, shown: false, moved: false, btn: false, timer: 0, fade: 0 })
  const dims = useRef({})
  dims.current = { size, knob: size * 0.43, R: size * 0.34, fixed, opacity: joyOpacity, editing }
  const edit = useRef(null)

  const knobEl = () => (dims.current.fixed ? fixedKnob.current : floatKnob.current)
  const baseEl = () => (dims.current.fixed ? fixedEl.current : floatEl.current)

  const pushRun = () => {
    const i = usePlayerStore.getState().input
    i.run = s.current.running || s.current.btn
  }
  // full opacity now; with hold=false it fades to 35% after 2 s (fixed base + run button only)
  const wake = (hold) => {
    const j = s.current
    clearTimeout(j.fade)
    const full = String(dims.current.opacity)
    if (fixedEl.current) fixedEl.current.style.opacity = full
    if (runEl.current) runEl.current.style.opacity = full
    if (hold || dims.current.editing) return
    j.fade = setTimeout(() => {
      const idle = String(Math.min(IDLE_FADE, dims.current.opacity))
      if (fixedEl.current) fixedEl.current.style.opacity = idle
      if (runEl.current) runEl.current.style.opacity = idle
    }, IDLE_MS)
  }
  const reset = () => {
    const j = s.current
    clearTimeout(j.timer)
    j.id = null
    j.running = false
    j.shown = false
    j.moved = false
    const i = usePlayerStore.getState().input
    i.x = 0
    i.y = 0
    i.run = j.btn
    if (floatEl.current) floatEl.current.style.opacity = '0'
    if (floatKnob.current) floatKnob.current.style.transform = 'translate3d(0, 0, 0)'
    if (fixedKnob.current) fixedKnob.current.style.transform = 'translate3d(0, 0, 0)'
  }

  useEffect(() => { touchCfg.moveLeft = moveLeft }, [moveLeft])
  useEffect(() => () => { touchCfg.joy = false }, [])

  // opacity follows the setting; fades when idle
  useEffect(() => { if (active) wake(false); return () => clearTimeout(s.current.fade) }, [active, joyOpacity, joyMode, runButton, editControls]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    touchCfg.joy = active && !editing
    if (!active) { s.current.btn = false; reset(); return }
    if (editing) { reset(); return }
    const j = s.current
    const place = () => {
      if (floatEl.current) floatEl.current.style.transform = `translate3d(${j.cx - dims.current.size / 2}px, ${j.cy - dims.current.size / 2}px, 0)`
    }
    const show = () => {
      if (j.id == null || j.shown) return
      j.shown = true
      if (floatEl.current) floatEl.current.style.opacity = String(dims.current.opacity)
    }
    const down = (e) => {
      if (j.id != null || e.pointerType === 'mouse') return
      const t = e.target
      if (!(t instanceof HTMLCanvasElement)) return // only the 3D view: panels, buttons and the navbar keep their touches
      const r = t.getBoundingClientRect()
      if ((e.clientX - r.left < r.width / 2) !== touchCfg.moveLeft) return // other half = look zone
      const d = dims.current
      if (d.fixed) {
        const b = fixedEl.current?.getBoundingClientRect()
        if (!b) return
        const cx = b.left + b.width / 2
        const cy = b.top + b.height / 2
        if (Math.hypot(e.clientX - cx, e.clientY - cy) > b.width * 0.75) return // fixed: the touch must start on the stick
        j.cx = cx
        j.cy = cy
        j.shown = true
        wake(true)
      } else {
        j.cx = e.clientX
        j.cy = e.clientY
        j.shown = false
        place()
        clearTimeout(j.timer)
        j.timer = setTimeout(show, SHOW_MS)
      }
      j.id = e.pointerId
      j.sx = e.clientX
      j.sy = e.clientY
      j.running = false
      j.moved = false
      const k = knobEl()
      if (k) k.style.transform = 'translate3d(0, 0, 0)'
    }
    const move = (e) => {
      if (e.pointerId !== j.id) return
      const d = dims.current
      let dx = e.clientX - j.cx
      let dy = e.clientY - j.cy
      const raw = Math.hypot(dx, dy)
      if (raw > d.R) {
        if (!d.fixed) { // floating: past the radius the base follows the thumb
          const over = raw - d.R
          j.cx += (dx / raw) * over
          j.cy += (dy / raw) * over
          place()
        }
        dx = (dx / raw) * d.R
        dy = (dy / raw) * d.R
      }
      const away = Math.hypot(e.clientX - j.sx, e.clientY - j.sy)
      if (!j.shown && away > SHOW_PX) show()
      if (!j.moved && away > DRAG_THRESHOLD) j.moved = true
      const nx = dx / d.R
      const ny = -dy / d.R
      const l = Math.min(Math.hypot(nx, ny), 1)
      // dead zone + rescale: 0 below DEAD, then 0..1 over the rest of the travel
      const k = l < DEAD ? 0 : (l - DEAD) / (1 - DEAD) / (l || 1)
      const was = j.running
      j.running = was ? l > RUN_OFF : l > RUN_ON
      if (j.running && !was) tap(8)
      const i = usePlayerStore.getState().input
      i.x = nx * k
      i.y = ny * k
      i.run = j.running || j.btn
      const kn = knobEl()
      if (kn) kn.style.transform = `translate3d(${dx}px, ${dy}px, 0)` // 1:1 with the thumb
    }
    const up = (e) => {
      if (e.pointerId !== j.id) return
      if (j.moved) dragState.until = performance.now() + 150 // the end of a walk drag is not a tap on a product
      reset()
      wake(false)
    }
    const out = () => { j.btn = false; reset() }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', out)
    document.addEventListener('visibilitychange', out)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', out)
      document.removeEventListener('visibilitychange', out)
      reset()
    }
  }, [active, editing]) // eslint-disable-line react-hooks/exhaustive-deps

  // Run button: hold to run
  const runDown = (e) => {
    if (editing) return startEdit(e, 'run')
    e.preventDefault()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    s.current.btn = true
    pushRun()
    tap(8)
    wake(true)
    e.currentTarget.style.transform = 'scale(0.92)'
  }
  const runUp = (e) => {
    if (editing) return endEdit(e)
    if (!s.current.btn) return
    s.current.btn = false
    pushRun()
    wake(false)
    e.currentTarget.style.transform = ''
  }

  // Edit controls: drag the fixed stick / run button; saved as px from its own edge and the bottom
  const startEdit = (e, which) => {
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture?.(e.pointerId)
    edit.current = { id: e.pointerId, which, x0: e.clientX, y0: e.clientY, el }
  }
  const moveEdit = (e) => {
    const d = edit.current
    if (!d || d.id !== e.pointerId) return
    d.el.style.transform = `translate3d(${e.clientX - d.x0}px, ${e.clientY - d.y0}px, 0)`
  }
  const endEdit = (e) => {
    const d = edit.current
    if (!d || d.id !== e.pointerId) return
    edit.current = null
    const r = d.el.getBoundingClientRect()
    d.el.style.transform = ''
    const W = window.innerWidth
    const H = window.innerHeight
    const onLeft = d.which === 'run' ? !moveLeft : moveLeft
    const dx = cl(Math.round(onLeft ? r.left : W - r.right), 8, Math.max(8, W / 2 - r.width - 8))
    const dy = cl(Math.round(H - r.bottom), 8, Math.max(8, H - r.height - 72))
    const st = useUiStore.getState()
    if (d.which === 'run') st.setRunPos({ dx, dy })
    else st.setJoyPos({ dx, dy })
  }

  if (!active) return null
  const edge = (p, left) => ({
    left: left ? `max(env(safe-area-inset-left), ${p.dx}px)` : 'auto',
    right: left ? 'auto' : `max(env(safe-area-inset-right), ${p.dx}px)`,
    top: 'auto',
    bottom: `max(env(safe-area-inset-bottom), ${p.dy}px)`,
  })
  const ring = editing ? 'ring-2 ring-white ring-offset-2 ring-offset-ink/60' : ''

  return (
    <>
      {fixed ? (
        <div
          ref={fixedEl}
          className={`tn-joy ${ring} rounded-full`}
          style={{ width: size, height: size, opacity: 0, ...edge(joyPos, moveLeft), pointerEvents: editing ? 'auto' : 'none' }}
          onPointerDown={editing ? (e) => startEdit(e, 'joy') : undefined}
          onPointerMove={editing ? moveEdit : undefined}
          onPointerUp={editing ? endEdit : undefined}
          onPointerCancel={editing ? endEdit : undefined}
          aria-hidden="true"
        >
          <div className="grid h-full w-full place-items-center rounded-full border border-white/70 bg-white/35 shadow-glass backdrop-blur-xl">
            <div ref={fixedKnob} className="rounded-full bg-ink/80 shadow-soft" style={{ width: size * 0.43, height: size * 0.43, willChange: 'transform' }} />
          </div>
        </div>
      ) : !editing ? (
        <div ref={floatEl} className="tn-joy" style={{ width: size, height: size, opacity: 0 }} aria-hidden="true">
          <div className="grid h-full w-full place-items-center rounded-full border border-white/70 bg-white/35 shadow-glass backdrop-blur-xl">
            <div ref={floatKnob} className="rounded-full bg-ink/80 shadow-soft" style={{ width: size * 0.43, height: size * 0.43, willChange: 'transform' }} />
          </div>
        </div>
      ) : null}
      {runButton && (
        <button
          ref={runEl}
          type="button"
          className={`tn-ctl glass-pill fixed z-30 grid place-items-center rounded-full text-xs font-extrabold tracking-wide text-ink ${ring}`}
          style={{ width: runSize, height: runSize, opacity: 0, touchAction: 'none', ...edge(runPos, !moveLeft) }}
          onPointerDown={runDown}
          onPointerMove={editing ? moveEdit : undefined}
          onPointerUp={runUp}
          onPointerCancel={runUp}
          onLostPointerCapture={runUp}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Run. Hold to run."
        >
          RUN
        </button>
      )}
    </>
  )
}
