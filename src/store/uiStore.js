import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/* Customer display settings (8A + 8B).
   lite          : show the 2D Classic Shop instead of the 3D store (persisted)
   motion        : 'system' follows the device, 'reduce' always reduces motion (persisted)
   onboarded     : the controls help card was dismissed (persisted)
   showCustomers : show the NPC customers (persisted)
   mouseLean     : the view leans toward the mouse, desktop only (persisted, default OFF)
   invertLook    : false = drag right looks right (like normal games), true = reversed, also first person (persisted)
   lookMode      : desktop mouse look: 'lock' (pointer lock, default), 'steer' (mouse near the left / right edge turns the view) or 'drag' (persisted)
   lookSens      : pointer-lock sensitivity, 0.3 to 3 (persisted)
   steerZones    : steer mode only: look around inside zones / product views without clicking (persisted, default ON)
   touchSens     : touch look sensitivity multiplier 0.3-3 (persisted, default 1)
   joySize       : 'S' | 'M' | 'L' (80 / 112 / 160 px), joyOpacity 0.3-1, handed 'right' (move stick left, look right) | 'left',
                   joyMode 'floating' | 'fixed', joyPos { dx, dy } px from the move-side edge / bottom (fixed mode), runPos the same for the run button,
                   invertY (touch look), runButton (optional hold-to-run button) - all persisted
   gyro          : optional gyro look, always OFF on load (not persisted: iOS asks permission again each session)
   editControls  : "Edit controls" drag mode is on (not persisted)
   headBob       : first-person head bob, never with Reduce motion (persisted, default OFF)
   footsteps     : soft footstep sound while walking (persisted, default OFF)
   sound         : ambient sound, always OFF on load (not persisted: browsers need a tap to start audio)
   qualityMode   : 'auto' | 0 | 1 | 2 (Settings > Quality). 'auto' lets TierController move the tier; a number pins it (a phone never goes above medium). Persisted
   quality       : 0 low | 1 medium | 2 high, moved by PerformanceMonitor (not persisted)
   webglFailed   : WebGL could not start or the context was lost (not persisted) */
const safe = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
  removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
}

export const useUiStore = create(
  persist(
    (set) => ({
      lite: false,
      motion: 'system',
      onboarded: false,
      showCustomers: true,
      mouseLean: false,
      lookMode: 'lock',
      lookSens: 1,
      invertLook: false,
      sound: false,
      headBob: false,
      joySize: 'M',
      joyOpacity: 0.8,
      handed: 'right',
      joyMode: 'floating',
      joyPos: { dx: 16, dy: 104 },
      runPos: { dx: 24, dy: 200 },
      invertY: false,
      runButton: false,
      gyro: false,
      editControls: false,
      steerZones: true,
      touchSens: 1,
      footsteps: false,
      quality: 2,
      qualityMode: 'auto',
      webglFailed: false,
      // Turning Lite off also clears a previous WebGL failure so the person can retry 3D
      setLite: (lite) => set(lite ? { lite } : { lite, webglFailed: false }),
      setMotion: (motion) => set({ motion }),
      setOnboarded: (onboarded) => set({ onboarded }),
      setShowCustomers: (showCustomers) => set({ showCustomers }),
      setMouseLean: (mouseLean) => set({ mouseLean }),
      setInvertLook: (invertLook) => set({ invertLook }),
      setLookMode: (lookMode) => set({ lookMode }),
      setLookSens: (lookSens) => set({ lookSens }),
      setSound: (sound) => set({ sound }),
      setHeadBob: (headBob) => set({ headBob }),
      setJoySize: (joySize) => set({ joySize }),
      setJoyOpacity: (v) => set({ joyOpacity: Math.min(1, Math.max(0.3, Number(v) || 0.8)) }),
      setHanded: (handed) => set({ handed }),
      setJoyMode: (joyMode) => set({ joyMode }),
      setJoyPos: (joyPos) => set({ joyPos }),
      setRunPos: (runPos) => set({ runPos }),
      setInvertY: (invertY) => set({ invertY }),
      setRunButton: (runButton) => set({ runButton }),
      setGyro: (gyro) => set({ gyro }),
      setEditControls: (editControls) => set({ editControls }),
      resetControlPos: () => set({ joyPos: { dx: 16, dy: 104 }, runPos: { dx: 24, dy: 200 } }),
      setSteerZones: (steerZones) => set({ steerZones }),
      setTouchSens: (touchSens) => set({ touchSens: Math.min(3, Math.max(0.3, Number(touchSens) || 1)) }),
      setFootsteps: (footsteps) => set({ footsteps }),
      setQualityMode: (qualityMode) => set({ qualityMode: qualityMode === 'auto' ? 'auto' : Math.min(2, Math.max(0, Number(qualityMode) || 0)) }),
      setQuality: (quality) => set((s) => (s.quality === quality ? s : { quality })),
      setWebglFailed: (webglFailed) => set({ webglFailed }),
    }),
    {
      name: 'technest-ui',
      version: 1,
      storage: createJSONStorage(() => safe),
      partialize: (s) => ({ lite: s.lite, motion: s.motion, onboarded: s.onboarded, showCustomers: s.showCustomers, mouseLean: s.mouseLean, invertLook: s.invertLook, headBob: s.headBob, footsteps: s.footsteps, lookMode: s.lookMode, lookSens: s.lookSens, qualityMode: s.qualityMode, steerZones: s.steerZones, touchSens: s.touchSens, joySize: s.joySize, joyOpacity: s.joyOpacity, handed: s.handed, joyMode: s.joyMode, joyPos: s.joyPos, runPos: s.runPos, invertY: s.invertY, runButton: s.runButton }),
    }
  )
)

export default useUiStore
