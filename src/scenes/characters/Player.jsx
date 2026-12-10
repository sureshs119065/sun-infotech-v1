import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import Human from './Human'
import { moveAndSlide } from './collision'
import { usePlayerStore, held, dragState } from '../../store/playerStore'
import { useCameraStore } from '../../store/cameraStore'
import { useUiStore } from '../../store/uiStore'
import { footstep } from '../../lib/footsteps'
import { ZONE_STANDS, DRAG_THRESHOLD } from '../roomConfig'

/* The customer. WASD / arrows walk (relative to the view the camera shows), Shift runs, E enters the nearest zone,
   joystick on touch. In a zone view the body is hidden; pressing WASD steps back out.
   Walks to a zone when the Navbar asks (playerStore.walkToZone) and enters it on arrival.
   Zone entry by hand: stand still (actual speed < 0.6) for 0.35 s inside the ring -> nearZone -> chip / key E.
   Idle / walk and facing use the ACTUAL speed after collisions (never runs in place against furniture). */
const WALK = 2.2
const RUN = 3.6
const AUTO = 3.2
const START_K = 0.12 // speeding up
const STOP_K = 0.08 // slowing down
const GIVE_UP_MS = 15000 // click-to-walk that never arrives
const ENTER_R = 1.1
const KEEP_R = 1.4 // once the chip is shown it stays until the customer is this far away
const STILL_SPEED = 0.6 // m/s
const STILL_TIME = 0.35 // s
const LOCK_MS = 1000 // after leaving a zone: ALL zones are locked for this long
const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']
const LETTERS = ['KeyW', 'KeyA', 'KeyS', 'KeyD']
const isTyping = (t) => t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || t.isContentEditable)

function nearestZone(m) {
  let best = null
  let bd = Infinity
  for (const z in ZONE_STANDS) {
    const d = Math.hypot(m.x - ZONE_STANDS[z].x, m.z - ZONE_STANDS[z].z)
    if (d < bd) { bd = d; best = z }
  }
  return { zone: best, dist: bd }
}

export default function Player() {
  const grp = useRef()
  const animRef = useRef(false)
  const stride = useRef(0) // metres walked since the last footstep sound
  const [walking, setWalking] = useState(false) // React state only flips between idle and walk, never per frame
  const motionRef = useRef(usePlayerStore.getState().motion) // shared with Human: real speed drives the walk cycle

  useEffect(() => {
    const down = (e) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      const cs = useCameraStore.getState()
      if (e.code === 'KeyE' && !e.repeat) {
        if (cs.mode !== 'store' || cs.uiOpen) return
        const n = nearestZone(usePlayerStore.getState().motion)
        if (n.dist < 3.2) usePlayerStore.getState().enterZone(n.zone)
        return
      }
      if (!KEYS.includes(e.code)) return
      if (e.code.startsWith('Arrow') && cs.mode !== 'store') return // arrows belong to the carousel inside a zone
      if (e.code.startsWith('Arrow')) e.preventDefault()
      held.add(e.code)
    }
    const up = (e) => held.delete(e.code)
    const clear = () => held.clear()
    const onVis = () => held.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', onVis)
    const unsub = useCameraStore.subscribe((s, prev) => {
      // a panel opens: no key stays "stuck" while the keyboard belongs to the panel
      if (s.uiOpen && !prev.uiOpen) held.clear()
      // leaving a zone: lock ALL zones for a moment so the customer is not pulled straight back in
      if (s.mode === 'store' && prev.mode !== 'store') {
        const ps = usePlayerStore.getState()
        ps.motion.lockUntil = performance.now() + LOCK_MS
        const z = prev.mode === 'product' ? prev.activeZone : prev.mode
        ps.motion.lockZone = ZONE_STANDS[z] ? z : null
        ps.setNearZone(null)
      }
    })
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', onVis)
      unsub()
      held.clear()
    }
  }, [])

  useFrame((_, delta) => {
    const g = grp.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    const ps = usePlayerStore.getState()
    const { motion: m, cam, input, controlsEnabled, viewMode, intro } = ps
    const cs = useCameraStore.getState()
    const canMove = controlsEnabled && !cs.uiOpen && intro === 'done'
    const inStore = cs.mode === 'store'
    g.visible = inStore && viewMode !== 'first' // first person: no body in front of the eyes

    // WASD inside a zone view = step back out
    if (canMove && cs.mode !== 'store' && cs.mode !== 'product' && LETTERS.some((k) => held.has(k))) {
      m.walkTo = null
      cs.goStore()
    }

    let tx = 0
    let tz = 0
    if (inStore && canMove) {
      let ix = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0) + input.x
      let iz = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) + input.y
      let len = Math.hypot(ix, iz)
      if (len > 0.05) {
        if (len > 1) { ix /= len; iz /= len; len = 1 }
        m.walkTo = null
        m.faceTo = null
        const H = viewMode === 'top' ? 0 : cam.eyaw // top view is north-up; otherwise relative to what the camera shows
        const top = held.has('ShiftLeft') || held.has('ShiftRight') || input.run ? RUN : WALK
        tx = (-Math.sin(H) * iz + Math.cos(H) * ix) * top
        tz = (-Math.cos(H) * iz - Math.sin(H) * ix) * top
      } else if (m.walkTo) {
        const w = m.walkTo
        const dx = w.x - m.x
        const dz = w.z - m.z
        const d = Math.hypot(dx, dz)
        if (d < 0.12) {
          m.walkTo = null
          if (w.heading != null) {
            m.faceTo = w.heading
            cam.ty = w.heading
          }
          if (w.zone) ps.enterZone(w.zone)
        } else if (performance.now() - w.t0 > GIVE_UP_MS) {
          m.walkTo = null
        } else {
          const sp = Math.min(AUTO, 0.25 + d * 1.8) // slows down smoothly near the target
          tx = (dx / d) * sp
          tz = (dz / d) * sp
        }
      }
    }

    // separate damping: speeding up 0.12, slowing down 0.08
    const k = Math.hypot(tx, tz) >= Math.hypot(m.vx, m.vz) ? START_K : STOP_K
    easing.damp(m, 'vx', tx, k, dt)
    easing.damp(m, 'vz', tz, k, dt)
    const prevSpeed = m.speed
    const raw = moveAndSlide(m, dt) // walls: slide along the tangent, velocity into the wall removed; m.speed = actual

    // click-to-walk target that cannot be reached (blocked by furniture): give up after a moment
    if (m.walkTo && dt > 0) {
      m.stuck = raw < 0.15 ? m.stuck + dt : 0
      if (m.stuck > 0.5) { m.walkTo = null; m.stuck = 0 }
    } else m.stuck = 0

    // stepping onto a zone's green ring enters it automatically (no key press). Not right after leaving that zone
    // (until the customer has walked out of its ring) and not for 1 s after leaving any zone.
    if (m.lockZone) {
      const ls = ZONE_STANDS[m.lockZone]
      if (!ls || Math.hypot(m.x - ls.x, m.z - ls.z) > 1.6) m.lockZone = null
    }
    if (inStore && canMove && !m.walkTo && performance.now() >= m.lockUntil) {
      const n = nearestZone(m)
      if (n.dist < ENTER_R && n.zone !== m.lockZone) ps.enterZone(n.zone)
    }

    // optional footstep sound: one soft step every ~0.7 m walked (store view only, off unless enabled in Settings)
    if (inStore && viewMode !== 'top' && m.speed > 0.4 && useUiStore.getState().footsteps && !document.hidden) {
      stride.current += m.speed * dt
      if (stride.current >= (m.speed > 2.8 ? 0.95 : 0.7)) {
        stride.current = 0
        footstep(m.speed > 2.8)
      }
    } else stride.current = 0

    if (dt > 0) m.acc += ((m.speed - prevSpeed) / dt - m.acc) * (1 - Math.exp(-dt / 0.1)) // body leans into acceleration

    // facing follows the ACTUAL movement (sliding along a wall turns along the wall, pushing into it never turns into it)
    const speed = m.speed
    const face0 = m.face
    if (viewMode === 'first' && inStore) easing.dampAngle(m, 'face', cam.eyaw, 0.08, dt) // body follows the eyes
    else if (speed > 0.1 && Math.hypot(m.vx, m.vz) > 0.3) {
      // turn toward the wanted movement (wall-pushing velocity is already removed, so never into a wall); a reversal
      // (W <-> S) is a full 180 degree turn, a little quicker
      const ta = Math.atan2(-m.vx, -m.vz)
      const dfa = ta - m.face
      easing.dampAngle(m, 'face', ta, Math.abs(Math.atan2(Math.sin(dfa), Math.cos(dfa))) > 2 ? 0.08 : 0.12, dt)
    }
    else if (m.faceTo != null) easing.dampAngle(m, 'face', m.faceTo, 0.15, dt)
    if (dt > 0) { // turn rate (shortest angle) -> body leans into turns
      const dfa = m.face - face0
      m.turn += (Math.atan2(Math.sin(dfa), Math.cos(dfa)) / dt - m.turn) * (1 - Math.exp(-dt / 0.1))
    }
    g.position.set(m.x, 0, m.z)
    g.rotation.y = m.face + Math.PI

    // idle / walk from the actual speed (hysteresis: no flicker around the threshold)
    const want = speed > (animRef.current ? 0.15 : 0.25)
    if (want !== animRef.current) {
      animRef.current = want
      setWalking(want)
    }
  })

  const topView = usePlayerStore((s) => s.viewMode === 'top')
  const inStoreMode = useCameraStore((s) => s.mode === 'store')

  return (
    <>
      <Human ref={grp} pose={walking ? 'walk' : 'idle'} motion={motionRef.current} shirt="#16A34A" pants="#222831" hair="#1B1410" skin="#D9A57E" shoes="#F5F5F5" />
      {/* Top view: tap / click the floor to walk there (a look-drag or pinch never counts as a tap) */}
      {topView && inStoreMode && (
        <mesh
          rotation-x={-Math.PI / 2}
          position={[0, 0.02, 0]}
          userData={{ floor: true }}
          onClick={(e) => {
            if (e.delta > DRAG_THRESHOLD || dragState.active || performance.now() < dragState.until) return
            e.stopPropagation()
            usePlayerStore.getState().walkToPoint(e.point.x, e.point.z)
          }}
        >
          <planeGeometry args={[13, 13]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}
