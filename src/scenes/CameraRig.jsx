import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { easing } from 'maath'
import * as THREE from 'three'
import { useCameraStore } from '../store/cameraStore'
import { FOV, STORE_POSE, zonePose, zoneRight, applyLimits, topPose } from './cameraPoses'
import { armLength } from './characters/collision'
import { usePlayerStore, buzz, held, dragState, touchCfg } from '../store/playerStore'
import { useUiStore } from '../store/uiStore'
import { DRAG_THRESHOLD, ROOM } from './roomConfig'
import { prefersReducedMotion } from '../lib/motion'

/* Drives the camera. Needs <OrbitControls makeDefault />.
   store mode   : third-person follow camera behind the customer (drag / mouse lean turn it, wheel / pinch zoom).
   zone mode    : damped move (maath) to face the zone, orbit off, slight pointer parallax.
   product mode : closer to the product (productFocus) or the zone.
   Going back to store mode flies the camera back behind the customer. */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const RETURN_MS = 1200 // the fly-back to the store always ends after this long
const RETURN_K = 0.6 // fly-back smoothing at the start, eased down to the normal constant
const BLEND_MS = 480 // ease-in of every zone enter / leave move (the camera accelerates, then settles)
const sstep = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }
const TAP_MS = 250 // a touch longer than this is a look-drag / press, never a tap on a product
const STEER_DEAD = 0.25 // steer mode: dead zone, share of the half-width / half-height around the centre
const STEER_MAX = Math.PI / 2 // steer mode: top turn speed (rad/s, about 90 deg/s) at the screen edge
const STEER_PITCH = 0.12 // steer mode: pitch range (rad), small on purpose
const KEY_TURN = 1.5 // Z / X and [ ] turn speed (rad/s, about 86 deg/s)
const TOUCH_MAXV = 6 // touch look inertia: top speed (rad/s)
const FOLLOW_K = 0.1 // third person / top: SAME damping constant for camera position and target

export default function CameraRig({ mobilePortrait, isMobile, fov }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)

  const returning = useRef(false)
  const basePos = useRef(new THREE.Vector3())
  const baseTarget = useRef(new THREE.Vector3())
  const goalPos = useRef(new THREE.Vector3())
  const goalTarget = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())
  const hover = useRef(false)
  const retAt = useRef(0)
  const blendAt = useRef(0) // time of the last zone enter / leave: drives the ease-in
  const bob = useRef({ phase: 0, amp: 0 }) // first-person head bob
  const baseFov = useRef(fov ?? (mobilePortrait ? FOV.mobile : FOV.desktop)) // FOV at rest (running widens it by up to 2.5 degrees)
  const lookAhead = useRef({ x: 0, z: 0 }) // third person look-ahead (smoothed)
  const gl = useThree((s) => s.gl)
  // zone look-around: dy / dp = from dragging (decays to 0 after release), hy / hp = from the mouse (hover),
  // yaw / pitch = smoothed final = clamp(drag + hover). Hover code only writes hy / hp, never the drag values.
  const look = useRef({ dy: 0, dp: 0, hy: 0, hp: 0, yaw: 0, pitch: 0 })
  const sph = useRef(new THREE.Spherical())
  const off = useRef(new THREE.Vector3())
  const lean = useRef({ hy: 0, hp: 0 }) // store view: mouse lean offset (never accumulates)
  const steer = useRef({ rate: 0, hp: 0, key: 0 }) // store view: steer turn rate (rad/s, damped), steer pitch offset, key turn rate
  const turnKeys = useRef({ l: false, r: false }) // Z / [ = left, X / ] = right
  const gyro = useRef({ y: 0, p: 0, ry: 0, rp: 0 }) // gyro look: small offset on top of touch look (rad), and the latest turn rates (rad/s)
  const gyroOn = useUiStore((s) => s.gyro)
  const inertia = useRef({ vy: 0, vp: 0 }) // touch look: coasting speed after the finger lifts (rad/s)
  const ptr = useRef({ x: 0, y: 0, in: false, drag: false, down: false }) // mouse position (-1..1), hover, drag (moved > threshold), pressed
  const portrait = useRef(mobilePortrait)
  portrait.current = mobilePortrait
  const size = useThree((st) => st.size)
  const landscape = useRef(false) // short landscape screen (phone on its side)
  landscape.current = size.width > size.height && size.height < 500

  // Pointers: every finger / mouse is tracked by pointerId (setPointerCapture on down, release on up).
  // store mode : first pointer = look-drag, two pointers = pinch zoom (third person), the remaining finger keeps looking.
  //              The joystick has its own pointer, so joystick + look-drag work at the same time.
  // zone mode  : mouse / pen drag looks around the zone; touch swipes belong to the carousel.
  // Drag right = look right (Settings > Invert look reverses it, first person included).
  useEffect(() => {
    const el = gl.domElement
    const pts = new Map() // store-mode pointers: id -> { x, y }
    let lookId = null
    let pinch = 0
    let zoneDrag = null // { id, x, y }
    let moved = 0
    let t0 = 0 // when the look finger went down
    let lastT = 0 // time of its last move
    const vel = { vy: 0, vp: 0 } // smoothed finger speed (rad/s)
    const inStore = () => useCameraStore.getState().mode === 'store'
    const cam = () => usePlayerStore.getState().cam
    const steerOn = () => useUiStore.getState().lookMode === 'steer' && hover.current && !prefersReducedMotion() // steer replaces mouse dragging (not under Reduce motion)
    const inMoveZone = (e) => {
      if (!touchCfg.joy) return false // no joystick live: the whole screen looks
      const r = el.getBoundingClientRect()
      return (e.clientX - r.left < r.width / 2) === touchCfg.moveLeft
    }
    const sign = () => (useUiStore.getState().invertLook ? -1 : 1)
    const grab = (id) => { try { el.setPointerCapture(id) } catch { /* ignore */ } }
    const free = (id) => { try { if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id) } catch { /* ignore */ } }
    const pinchDist = () => {
      const [a, b] = [...pts.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    const markDrag = (type) => {
      if (!ptr.current.drag) {
        ptr.current.drag = true
        dragState.active = true
      }
      if (type === 'mouse' && useUiStore.getState().lookMode !== 'steer') document.body.style.cursor = 'grabbing'
    }
    const clearDrag = () => {
      if (ptr.current.drag) dragState.until = performance.now() + 150 // the tap that ends a drag is not a click
      ptr.current.drag = false
      ptr.current.down = false
      dragState.active = false
      moved = 0
      document.body.style.cursor = ''
    }
    const endAll = () => {
      pts.forEach((_, id) => free(id))
      if (zoneDrag) free(zoneDrag.id)
      pts.clear()
      lookId = null
      pinch = 0
      zoneDrag = null
      inertia.current.vy = 0
      inertia.current.vp = 0
      clearDrag()
    }
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      if (inStore()) {
        if (usePlayerStore.getState().viewMode === 'top') return // top view: tap the floor to walk
        if (e.pointerType === 'mouse' ? steerOn() : inMoveZone(e)) return // steer: the mouse never drags; touch: the move half belongs to the joystick
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
        grab(e.pointerId)
        if (pts.size === 1) {
          lookId = e.pointerId
          moved = 0
          t0 = lastT = performance.now()
          vel.vy = vel.vp = 0
          inertia.current.vy = inertia.current.vp = 0 // a new touch stops the coasting
        }
        else if (pts.size === 2) { lookId = null; pinch = pinchDist(); markDrag('touch') }
        return
      }
      if (e.pointerType === 'touch') return
      if (steerOn() && useUiStore.getState().steerZones) return // steer: zones are looked at with the mouse position, no drag
      zoneDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      grab(e.pointerId)
      ptr.current.down = true
      moved = 0
    }
    const move = (e) => {
      if (pts.has(e.pointerId)) {
        const p = pts.get(e.pointerId)
        const dx = e.clientX - p.x
        const dy = e.clientY - p.y
        p.x = e.clientX
        p.y = e.clientY
        if (!inStore()) return
        const vm = usePlayerStore.getState().viewMode
        const c = cam()
        if (pts.size >= 2) {
          const dist = pinchDist()
          if (vm === 'third') c.td = clamp(c.td - (dist - pinch) * 0.012, 1.6, 6.5)
          pinch = dist
          return
        }
        if (e.pointerId !== lookId) return
        const first = vm === 'first'
        const touchy = e.pointerType !== 'mouse'
        const ui0 = useUiStore.getState()
        const sg = sign() * (touchy ? ui0.touchSens : 1)
        const sgp = sg * (touchy && ui0.invertY ? -1 : 1) // Invert Y (touch) flips up / down only
        const dYaw = -sg * dx * (first ? 0.004 : 0.0045) // drag right -> look right
        const tp0 = c.tp
        c.ty += dYaw
        c.tp = first ? clamp(c.tp - sgp * dy * 0.003, -0.6, 0.6) : clamp(c.tp - sgp * dy * 0.0035, -0.65, 0.35) // drag up -> look up
        if (touchy) { // finger speed for the inertia (smoothed)
          const now = performance.now()
          const dts = Math.max(0.001, (now - lastT) / 1000)
          lastT = now
          vel.vy += (dYaw / dts - vel.vy) * 0.4
          vel.vp += ((c.tp - tp0) / dts - vel.vp) * 0.4
        }
        moved += Math.abs(dx) + Math.abs(dy)
        if (moved > DRAG_THRESHOLD) markDrag(e.pointerType)
        return
      }
      if (zoneDrag && e.pointerId === zoneDrag.id) {
        const dx = e.clientX - zoneDrag.x
        const dy = e.clientY - zoneDrag.y
        zoneDrag.x = e.clientX
        zoneDrag.y = e.clientY
        const prod = useCameraStore.getState().mode === 'product'
        const ly = prod ? 0.5 : 0.8
        const lp = prod ? 0.22 : 0.32
        const sg = sign()
        const L = look.current
        L.dy = clamp(L.dy - sg * dx * 0.0042, -ly, ly) // drag values only; hover never touches them
        L.dp = clamp(L.dp - sg * dy * 0.003, -lp, lp)
        moved += Math.abs(dx) + Math.abs(dy)
        if (moved > DRAG_THRESHOLD) markDrag(e.pointerType)
      }
    }
    const up = (e) => {
      const wasLook = e.pointerId === lookId
      if (pts.delete(e.pointerId)) {
        free(e.pointerId)
        if (wasLook && e.pointerType !== 'mouse') {
          const now = performance.now()
          if (now - t0 > TAP_MS) dragState.until = now + 150 // a press held longer than a tap never opens a product
          if (pts.size === 0 && moved > DRAG_THRESHOLD && now - lastT < 80 && !prefersReducedMotion()) {
            inertia.current.vy = clamp(vel.vy, -TOUCH_MAXV, TOUCH_MAXV) // flick: keep turning, then ease out
            inertia.current.vp = clamp(vel.vp, -TOUCH_MAXV, TOUCH_MAXV)
          }
        }
        if (pts.size === 1) { lookId = [...pts.keys()][0]; pinch = 0; moved = DRAG_THRESHOLD + 1 } // after a pinch the last finger keeps looking
        else if (pts.size === 0) lookId = null
        else pinch = pinchDist()
      }
      if (zoneDrag && e.pointerId === zoneDrag.id) { free(zoneDrag.id); zoneDrag = null }
      if (pts.size === 0 && !zoneDrag) clearDrag()
    }
    const wheel = (e) => {
      if (!inStore()) return
      e.preventDefault()
      if (usePlayerStore.getState().viewMode !== 'third') return
      const c = cam()
      c.td = clamp(c.td + e.deltaY * 0.003, 1.6, 6.5)
    }
    const hoverMove = (e) => {
      if (e.pointerType !== 'mouse') return
      const r = el.getBoundingClientRect()
      ptr.current.x = ((e.clientX - r.left) / r.width) * 2 - 1
      ptr.current.y = -(((e.clientY - r.top) / r.height) * 2 - 1)
      ptr.current.in = true
    }
    const hoverOut = () => (ptr.current.in = false) // also fires when the mouse moves onto a UI panel above the canvas
    // browser gestures: no context menu, text selection, pull-to-refresh or pinch-zoom on the canvas
    const stop = (e) => e.preventDefault()
    const stopTouch = (e) => e.cancelable && e.preventDefault()
    const out = () => { ptr.current.in = false; endAll() }
    const multi = (e) => { if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault() } // no browser pinch-zoom / page gestures from a 2-finger touch
    el.addEventListener('pointermove', hoverMove)
    el.addEventListener('pointerleave', hoverOut)
    el.addEventListener('pointerdown', down)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('contextmenu', stop)
    el.addEventListener('selectstart', stop)
    el.addEventListener('dragstart', stop)
    el.addEventListener('touchstart', multi, { passive: false })
    el.addEventListener('touchmove', stopTouch, { passive: false })
    el.addEventListener('lostpointercapture', up)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', out)
    document.addEventListener('visibilitychange', out)
    document.addEventListener('gesturestart', stop) // iOS Safari pinch-zoom
    document.addEventListener('gesturechange', stop)
    document.documentElement.classList.add('tn-3d') // no page scroll / rubber-band while the 3D store is open
    const unsub = useCameraStore.subscribe((s, prev) => {
      if (s.mode !== prev.mode || s.activeProduct !== prev.activeProduct) {
        look.current.dy = 0
        look.current.dp = 0
        endAll() // a mode change never keeps a half-finished drag
      }
      // haptic tick on zone entry and product open
      if (s.mode !== prev.mode && s.mode !== 'store' && (prev.mode === 'store' || s.mode === 'product')) buzz(10)
    })
    const unsubView = usePlayerStore.subscribe((s, prev) => { if (s.viewMode !== prev.viewMode) endAll() })
    return () => {
      endAll()
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointermove', hoverMove)
      el.removeEventListener('pointerleave', hoverOut)
      el.removeEventListener('contextmenu', stop)
      el.removeEventListener('selectstart', stop)
      el.removeEventListener('dragstart', stop)
      el.removeEventListener('touchstart', multi)
      el.removeEventListener('touchmove', stopTouch)
      el.removeEventListener('lostpointercapture', up)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', out)
      document.removeEventListener('visibilitychange', out)
      document.removeEventListener('gesturestart', stop)
      document.removeEventListener('gesturechange', stop)
      document.documentElement.classList.remove('tn-3d')
      document.body.style.cursor = ''
      unsub()
      unsubView()
    }
  }, [gl])

  // Gyro look (Settings, off by default): turn rates from the phone, mapped by screen rotation, applied in useFrame as a small offset
  useEffect(() => {
    const g = gyro.current
    g.ry = 0
    g.rp = 0
    if (!gyroOn) return
    const DEG = Math.PI / 180
    const onMotion = (e) => {
      const r = e.rotationRate
      if (!r) return
      const a = (((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) + 360) % 360
      let yawR
      let xR
      if (a === 90) { yawR = r.beta; xR = -r.gamma } else if (a === 180) { yawR = -r.gamma; xR = -r.beta } else if (a === 270) { yawR = -r.beta; xR = r.gamma } else { yawR = r.gamma; xR = r.beta }
      g.ry = (yawR || 0) * DEG // phone turns left -> view turns left
      g.rp = -(xR || 0) * DEG // top of the phone tilts away -> look up
    }
    const zero = () => { g.ry = 0; g.rp = 0 }
    window.addEventListener('devicemotion', onMotion)
    window.addEventListener('blur', zero)
    document.addEventListener('visibilitychange', zero)
    return () => {
      window.removeEventListener('devicemotion', onMotion)
      window.removeEventListener('blur', zero)
      document.removeEventListener('visibilitychange', zero)
      zero()
    }
  }, [gyroOn])

  // Keyboard turning: Z / [ turn left, X / ] turn right (the view keeps turning while held, damped in useFrame)
  useEffect(() => {
    const k = turnKeys.current
    const typing = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
    const L = (c) => c === 'KeyZ' || c === 'BracketLeft'
    const Rr = (c) => c === 'KeyX' || c === 'BracketRight'
    const dn = (e) => {
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      if (L(e.code)) { k.l = true; e.preventDefault() } else if (Rr(e.code)) { k.r = true; e.preventDefault() }
    }
    const upk = (e) => { if (L(e.code)) k.l = false; else if (Rr(e.code)) k.r = false }
    const clr = () => { k.l = false; k.r = false }
    window.addEventListener('keydown', dn)
    window.addEventListener('keyup', upk)
    window.addEventListener('blur', clr)
    document.addEventListener('visibilitychange', clr)
    const unsub = useCameraStore.subscribe((st, prev) => { if (st.uiOpen && !prev.uiOpen) clr() })
    return () => {
      window.removeEventListener('keydown', dn)
      window.removeEventListener('keyup', upk)
      window.removeEventListener('blur', clr)
      document.removeEventListener('visibilitychange', clr)
      unsub()
      clr()
    }
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    hover.current = mq.matches
    const on = (e) => (hover.current = e.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  // FOV and start pose follow the viewport (portrait phones: wider FOV, pulled back)
  useEffect(() => {
    if (!controls) return
    camera.fov = fov ?? (mobilePortrait ? FOV.mobile : FOV.desktop)
    baseFov.current = camera.fov
    camera.updateProjectionMatrix()
    if (useCameraStore.getState().mode === 'store') {
      const p = STORE_POSE[mobilePortrait ? 'mobile' : 'desktop']
      camera.position.set(...p.pos)
      controls.target.set(...p.target)
      if (usePlayerStore.getState().intro === 'wait') topPose(mobilePortrait, camera.position, controls.target) // intro starts from above
      applyLimits(controls, 'free', isMobile)
      controls.update()
    }
    controls.enabled = false // the rig drives the camera in every mode
  }, [controls, camera, mobilePortrait, isMobile, fov])

  // Entering / leaving store mode
  useEffect(() => {
    if (!controls) return
    return useCameraStore.subscribe((s, prev) => {
      const wasStore = prev.mode === 'store'
      const isStore = s.mode === 'store'
      if (wasStore !== isStore) blendAt.current = performance.now()
      if (wasStore && !isStore) {
        returning.current = false
        controls.enabled = false
        applyLimits(controls, 'free', isMobile)
      } else if (!wasStore && isStore) {
        returning.current = true
        retAt.current = performance.now()
        controls.enabled = false
      }
    })
  }, [controls, camera, isMobile])

  useFrame((state, delta) => {
    const c = controls
    if (!c) return
    const dt = Math.min(delta, 0.1) // real time down to 10 fps (was slow motion below 20)
    const calm = prefersReducedMotion() // device setting OR the in-app Reduce motion toggle
    const smooth = calm ? 0.05 : RETURN_K
    const st = useCameraStore.getState()

    // running widens the FOV by 2.5 degrees (damped), back to normal at rest, in zones and with reduce motion
    {
      const ps = usePlayerStore.getState()
      const runK = st.mode === 'store' && !calm && ps.viewMode !== 'top' ? clamp((ps.motion.speed - 2.6) / 0.9, 0, 1) : 0
      const tf = baseFov.current + 2.5 * runK
      if (Math.abs(camera.fov - tf) > 0.01) {
        easing.damp(camera, 'fov', tf, 0.25, dt)
        camera.updateProjectionMatrix()
      }
    }

    if (st.mode === 'store') {
      const { cam, motion: m } = usePlayerStore.getState()
      const ui = useUiStore.getState()
      const S = steer.current
      {
        const ps = usePlayerStore.getState()
        const sg = ui.invertLook ? -1 : 1
        // Steer mode (mouse): 25% dead zone, smoothstep up to ~90 deg/s at the edge, small pitch range, fully damped.
        // Stops when the pointer leaves the canvas (UI, other window), a panel is open, the tab is hidden, during the intro
        // and with Reduce motion (no auto-steer).
        let tr = 0
        let tpit = 0
        if (ui.lookMode === 'steer' && hover.current && ptr.current.in && !ptr.current.drag && !ptr.current.down && !st.uiOpen && !calm && ps.viewMode !== 'top' && ps.intro === 'done' && !document.hidden) {
          const ux = Math.max(0, (Math.abs(ptr.current.x) - STEER_DEAD) / (1 - STEER_DEAD))
          const uy = Math.max(0, (Math.abs(ptr.current.y) - STEER_DEAD) / (1 - STEER_DEAD))
          tr = -Math.sign(ptr.current.x) * sstep(ux) * STEER_MAX * sg // mouse right -> look right (ty decreases)
          tpit = Math.sign(ptr.current.y) * sstep(uy) * STEER_PITCH * sg // mouse up -> look up
        }
        easing.damp(S, 'rate', tr, 0.25, dt)
        easing.damp(S, 'hp', tpit, 0.3, dt)
        // Z / X and [ ] : keyboard turning, same in every look mode
        const tk = ps.viewMode !== 'top' && !st.uiOpen && ps.intro === 'done' ? (turnKeys.current.r ? 1 : 0) - (turnKeys.current.l ? 1 : 0) : 0
        easing.damp(S, 'key', tk * KEY_TURN, calm ? 0.02 : 0.1, dt)
        if (Math.abs(S.rate) > 1e-4) cam.ty += S.rate * dt
        if (Math.abs(S.key) > 1e-4) cam.ty -= S.key * dt
        // gyro: a small, self-centring offset (max about 20 deg yaw / 11 deg pitch); none in top view, with a panel open or with Reduce motion
        const G = gyro.current
        if (ui.gyro && !calm && ps.viewMode !== 'top' && !st.uiOpen && ps.intro === 'done') {
          const ry = Math.abs(G.ry) < 0.035 ? 0 : G.ry // ignore hand tremor (about 2 deg/s)
          const rp = Math.abs(G.rp) < 0.035 ? 0 : G.rp
          G.y = clamp(G.y + ry * dt, -0.35, 0.35)
          G.p = clamp(G.p + rp * dt, -0.2, 0.2)
        }
        easing.damp(G, 'y', 0, 2.5, dt)
        easing.damp(G, 'p', 0, 2.5, dt)
        // touch look inertia: coast after a flick, ease out (none with Reduce motion)
        const I = inertia.current
        if (I.vy || I.vp) {
          if (calm || Math.abs(I.vy) + Math.abs(I.vp) < 0.02) { I.vy = 0; I.vp = 0 } else {
            cam.ty += I.vy * dt
            cam.tp = ps.viewMode === 'first' ? clamp(cam.tp + I.vp * dt, -0.6, 0.6) : clamp(cam.tp + I.vp * dt, -0.65, 0.35)
            const k = Math.exp(-dt * 4.5)
            I.vy *= k
            I.vp *= k
          }
        }
      }
      // third person: the view turns toward where the customer walks (forward and sideways, not backwards),
      // never while the person is dragging / just dragged, so manual looking is not fought
      {
        const vmode = usePlayerStore.getState().viewMode
        const free = !ptr.current.down && !ptr.current.drag && !dragState.active && performance.now() - dragState.until > 1500 && Math.abs(S.rate) < 0.02 && Math.abs(S.key) < 0.02 && Math.abs(inertia.current.vy) < 0.05
        if (vmode === 'third' && free && m.speed > 0.8) {
          const df = m.face - cam.ty
          if (Math.abs(Math.atan2(Math.sin(df), Math.cos(df))) < 1.7) easing.dampAngle(cam, 'ty', m.face, 0.7, dt)
        }
      }
      easing.dampAngle(cam, 'yaw', cam.ty, 0.12, dt)
      easing.damp(cam, 'pitch', cam.tp, 0.12, dt)
      easing.damp(cam, 'dist', cam.td, 0.15, dt)

      const { viewMode, intro, introStart } = usePlayerStore.getState()
      const now = performance.now()

      // Mouse lean (Settings > "Mouse look lean", default OFF): big dead zone, half strength. Never while a move key is held,
      // while the pointer is over UI or outside the canvas (ptr.in), while dragging, on touch (hover.current) or with a panel open.
      const Ln = lean.current
      let hx = 0
      let hp = 0
      let moveHeld = false
      for (let i = 0; i < MOVE_KEYS.length; i++) if (held.has(MOVE_KEYS[i])) { moveHeld = true; break }
      if (viewMode !== 'top' && ui.mouseLean && ui.lookMode === 'drag' && hover.current && ptr.current.in && !ptr.current.drag && !ptr.current.down && !moveHeld && !st.uiOpen && !calm) {
        const px = ptr.current.x
        hx = -Math.sign(px) * Math.max(0, (Math.abs(px) - 0.25) / 0.75) * (viewMode === 'first' ? 0.15 : 0.2)
        hp = ptr.current.y * 0.05
      }
      easing.damp(Ln, 'hy', hx, 0.4, dt)
      easing.damp(Ln, 'hp', hp, 0.4, dt)
      cam.eyaw = cam.yaw + Ln.hy + gyro.current.y // what the camera shows: movement is relative to this, so W is always "up" on screen

      const holdTop = intro === 'wait' || (intro === 'playing' && now - introStart < 1400)
      const K = calm ? 0.05 : FOLLOW_K
      let kPos = K
      let kTgt = K

      if (holdTop || viewMode === 'top') {
        topPose(portrait.current, goalPos.current, goalTarget.current)
        if (intro === 'wait') { kPos = 0.2; kTgt = 0.2 }
      } else if (viewMode === 'first') {
        const yaw = cam.eyaw
        const pitch = Math.min(0.6, Math.max(-0.6, cam.pitch + Ln.hp + S.hp + gyro.current.p))
        const cp = Math.cos(pitch)
        const lx = -Math.sin(yaw) * cp
        const lz = -Math.cos(yaw) * cp
        // optional head bob (Settings): only while walking, never with Reduce motion
        const B = bob.current
        const want = !calm && useUiStore.getState().headBob ? clamp((m.speed - 0.3) / 1.2, 0, 1) : 0
        easing.damp(B, 'amp', want, 0.15, dt)
        B.phase += dt * m.speed * 4.2
        const bobY = Math.sin(B.phase * 2) * 0.028 * B.amp
        const bobX = Math.sin(B.phase) * 0.018 * B.amp
        goalPos.current.set(m.x - Math.sin(yaw) * 0.1 + Math.cos(yaw) * bobX, 1.62 + bobY, m.z - Math.cos(yaw) * 0.1 - Math.sin(yaw) * bobX)
        goalTarget.current.set(goalPos.current.x + lx * 4, 1.62 + Math.sin(pitch) * 4, goalPos.current.z + lz * 4)
        kPos = 0.04
        kTgt = 0.04
      } else {
        const yaw = cam.eyaw
        const pitch = Math.min(0.5, Math.max(-0.75, cam.pitch + Ln.hp + S.hp + gyro.current.p))
        const cp = Math.cos(pitch)
        const ph = portrait.current
        const ls = landscape.current
        const D = cam.dist * (ph ? 1.2 : ls ? 0.85 : 1)
        // phones: aim past and above the customer so they sit low in the frame (above the navbar) with the zone ahead
        const ahead = ph ? 1.0 : ls ? 0.7 : 0
        const aimY = ph ? 1.95 : ls ? 1.6 : 1.35
        // look-ahead: the target moves ~0.3 m in the direction of the ACTUAL movement (smoothed, so no jitter when stopping)
        const A = lookAhead.current
        let lx = 0
        let lz = 0
        if (!calm) {
          lx = m.avx * (0.3 / 2.2)
          lz = m.avz * (0.3 / 2.2)
          const ll = Math.hypot(lx, lz)
          if (ll > 0.3) { lx *= 0.3 / ll; lz *= 0.3 / ll }
        }
        easing.damp(A, 'x', lx, 0.3, dt)
        easing.damp(A, 'z', lz, 0.3, dt)
        goalTarget.current.set(m.x - Math.sin(yaw) * ahead + A.x, aimY, m.z - Math.cos(yaw) * ahead + A.z)
        const px = m.x + Math.sin(yaw) * cp * D
        const pz = m.z + Math.cos(yaw) * cp * D
        const py = clamp(1.35 - Math.sin(pitch) * D, 0.45, ROOM.height - 0.3) // never below the floor or through the ceiling
        const t = armLength(m.x, m.z, px, pz) // spring arm: never through walls or furniture
        goalPos.current.set(m.x + (px - m.x) * t, 1.35 + (py - 1.35) * t, m.z + (pz - m.z) * t)
      }

      if (intro === 'playing' && !holdTop) { kPos = 0.9; kTgt = 0.9 } // the glide down
      else if (now - usePlayerStore.getState().motion.switchAt < 1200) { kPos = Math.max(kPos, 0.35); kTgt = Math.max(kTgt, 0.3) } // view switch

      // fly-back after a zone: smoothing eases from RETURN_K down to the normal constant, ends by distance OR after RETURN_MS
      let pPos = kPos
      let pTgt = kTgt
      let rt = 0
      if (returning.current) {
        rt = clamp((now - retAt.current) / RETURN_MS, 0, 1)
        pPos = Math.max(kPos, smooth + (kPos - smooth) * rt)
        pTgt = Math.max(kTgt, smooth + (kTgt - smooth) * rt)
        if (calm) { pPos = kPos; pTgt = kTgt }
      }
      const ramp = returning.current && !calm ? 0.15 + 0.85 * sstep((now - retAt.current) / BLEND_MS) : 1
      // safety net: whatever the mode computed, the camera stays inside the room (walls, floor, ceiling)
      goalPos.current.x = clamp(goalPos.current.x, -6.8, 6.8)
      goalPos.current.z = clamp(goalPos.current.z, -6.8, 6.8)
      goalPos.current.y = clamp(goalPos.current.y, 0.3, ROOM.height - 0.25)
      easing.damp3(camera.position, goalPos.current, pPos, dt * ramp)
      easing.damp3(c.target, goalTarget.current, pTgt, dt * ramp)
      c.update()
      if (intro === 'playing' && !holdTop && (camera.position.distanceTo(goalPos.current) < 0.3 || now - introStart > 6500)) {
        usePlayerStore.getState().finishIntro()
      }
      if (returning.current && (rt >= 1 || (camera.position.distanceTo(goalPos.current) < 0.08 && c.target.distanceTo(goalTarget.current) < 0.05))) {
        returning.current = false
        applyLimits(c, 'free', isMobile)
        c.enabled = false
      }
      if (!returning.current && !st.arrived) st.setArrived(true) // always arrives, even while the customer walks
      return
    }

    // Zone or product mode
    if (!st.activeZone) return
    zonePose(st.activeZone, mobilePortrait, st.mode === 'product' ? st.productFocus : null, st.mode === 'product', basePos.current, baseTarget.current)

    goalPos.current.copy(basePos.current)
    if (st.mode !== 'product' && hover.current && !calm) {
      zoneRight(st.activeZone, right.current)
      goalPos.current.addScaledVector(right.current, state.pointer.x * 0.28)
      goalPos.current.y += state.pointer.y * 0.1
    }

    // look-around: swing the goal around the target (azimuth / polar). final = clamp(drag + hover), smoothed.
    const L = look.current
    const prod = st.mode === 'product'
    const ly = prod ? 0.5 : 0.8
    const lp = prod ? 0.22 : 0.32
    let tHy = 0
    let tHp = 0
    const ui2 = useUiStore.getState()
    if (hover.current && ptr.current.in && !ptr.current.down && !calm && (ui2.lookMode !== 'steer' || ui2.steerZones)) { // steer: "Look without clicking" can turn this off
      const k = prod ? 0.45 : 0.75
      const zx = Math.sign(ptr.current.x) * Math.max(0, (Math.abs(ptr.current.x) - 0.06) / 0.94)
      tHy = -zx * k
      tHp = ptr.current.y * 0.16 * (k / 0.75)
    }
    easing.damp(L, 'hy', tHy, 0.25, dt) // hover only writes hy / hp
    easing.damp(L, 'hp', tHp, 0.25, dt)
    if (!ptr.current.down) { // released: the dragged look settles back to 0 in about 1.5 s
      easing.damp(L, 'dy', 0, 0.5, dt)
      easing.damp(L, 'dp', 0, 0.5, dt)
    }
    easing.damp(L, 'yaw', clamp(L.dy + L.hy, -ly, ly), 0.32, dt)
    easing.damp(L, 'pitch', clamp(L.dp + L.hp, -lp, lp), 0.32, dt)
    if (Math.abs(L.yaw) > 1e-4 || Math.abs(L.pitch) > 1e-4) {
      off.current.copy(goalPos.current).sub(baseTarget.current)
      sph.current.setFromVector3(off.current)
      sph.current.theta += L.yaw
      sph.current.phi = Math.min(2.0, Math.max(0.55, sph.current.phi + L.pitch))
      off.current.setFromSpherical(sph.current)
      goalPos.current.copy(baseTarget.current).add(off.current)
    }

    const zr = calm ? 1 : 0.15 + 0.85 * sstep((performance.now() - blendAt.current) / BLEND_MS)
    goalPos.current.x = clamp(goalPos.current.x, -6.8, 6.8)
    goalPos.current.z = clamp(goalPos.current.z, -6.8, 6.8)
    goalPos.current.y = clamp(goalPos.current.y, 0.3, ROOM.height - 0.25)
    easing.damp3(camera.position, goalPos.current, smooth, dt * zr)
    easing.damp3(c.target, baseTarget.current, smooth, dt * zr)
    c.update()

    if (!st.arrived && camera.position.distanceTo(basePos.current) < 0.12 && c.target.distanceTo(baseTarget.current) < 0.08) {
      st.setArrived(true)
    }
  })

  return null
}
