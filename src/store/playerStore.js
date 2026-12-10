import { create } from 'zustand'
import { ZONE_STANDS, ENTRANCE, PLAYER_RADIUS } from '../scenes/roomConfig'
import { resolve } from '../scenes/characters/collision'
import { prefersReducedMotion } from '../lib/motion'
import { useCameraStore } from './cameraStore'
import { useServiceStore } from './serviceStore'

/* Customer (player) state.
   motion / cam / input are MUTABLE objects read every frame (no re-render); only viewMode and
   controlsEnabled are reactive.
   motion : x, z, vx, vz (wanted, damped), avx / avz / speed (ACTUAL velocity after collisions), acc (m/s^2) / turn (rad/s) for
            the body lean, face (heading), faceTo,
            still (s inside a zone ring), lockUntil (ms: all zones locked after leaving one), walkTo { x, z, zone, heading }
   cam    : yaw / pitch / dist (smoothed) and their targets ty / tp / td; eyaw = yaw + mouse lean (what the camera shows,
            used for camera-relative walking)
   nearZone : zone the customer can enter now (reactive, drives the "Tap to enter" / "Press E" chip)
   input  : joystick x (right) / y (forward), run */
export const held = new Set() // keyboard codes currently down
// Look-drag state shared with click handlers: active while dragging, `until` (ms) keeps taps suppressed just after
export const dragState = { active: false, until: 0 }

// Touch layout shared by the joystick (move zone) and CameraRig (look zone).
// joy: the floating joystick is live (so the move half belongs to it); moveLeft: move zone on the left half (3C can flip it).
export const touchCfg = { joy: false, moveLeft: true }

// Tiny haptic tick (zone entry, product open). Silent when unsupported or when motion is reduced.
export const buzz = (ms = 10) => {
  try {
    if (!prefersReducedMotion() && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms)
  } catch { /* ignore */ }
}

export const usePlayerStore = create((set, get) => ({
  viewMode: 'third', // 'top' | 'third' | 'first'
  intro: 'wait', // 'wait' (loading, top view) | 'playing' | 'done'
  introStart: 0,
  controlsEnabled: true,
  motion: { switchAt: 0, stuck: 0, x: ENTRANCE.x, z: ENTRANCE.z, vx: 0, vz: 0, avx: 0, avz: 0, speed: 0, acc: 0, turn: 0, face: 0, faceTo: null, still: 0, lockUntil: 0, lockZone: null, walkTo: null },
  cam: { yaw: 0, eyaw: 0, pitch: -0.2, ty: 0, tp: -0.2, dist: 3.4, td: 3.4 },
  nearZone: null,
  input: { x: 0, y: 0, run: false },

  setViewMode: (viewMode) => {
    const { cam, motion } = get()
    cam.tp = viewMode === 'first' ? 0 : -0.2
    motion.switchAt = performance.now()
    set({ viewMode })
  },
  cycleView: () => {
    const order = ['third', 'first', 'top']
    get().setViewMode(order[(order.indexOf(get().viewMode) + 1) % order.length])
  },
  // intro: top view of the whole store, then a glide down behind the customer
  startIntro: () => {
    if (get().intro !== 'wait') return
    set(prefersReducedMotion() ? { intro: 'done' } : { intro: 'playing', introStart: performance.now() })
  },
  finishIntro: () => set({ intro: 'done' }),
  setNearZone: (nearZone) => set((s) => (s.nearZone === nearZone ? s : { nearZone })),
  // Enter a zone (chip tap, key E, Navbar arrival). The Service Desk also opens its panel.
  enterZone: (zone) => {
    const cs = useCameraStore.getState()
    if (cs.mode !== 'store') return
    cs.goZone(zone)
    if (zone === 'services') useServiceStore.getState().openPanel?.()
    set({ nearZone: null })
  },
  setControlsEnabled: (controlsEnabled) => set({ controlsEnabled }),

  // Navbar: the customer walks to the zone and enters it on arrival
  walkToZone: (zone) => {
    const s = ZONE_STANDS[zone]
    if (!s) return
    const m = get().motion
    m.walkTo = { x: s.x, z: s.z, zone, heading: s.heading, t0: performance.now() }
    m.faceTo = null
  },
  walkToPoint: (x, z, heading = null) => {
    const m = get().motion
    // the goal always ends inside the room and outside furniture (a tap on a table walks to its edge)
    const g = { x, z }
    resolve(g, PLAYER_RADIUS + 0.05)
    m.walkTo = { x: g.x, z: g.z, zone: null, heading, t0: performance.now() }
    m.faceTo = null
  },
}))
export default usePlayerStore
