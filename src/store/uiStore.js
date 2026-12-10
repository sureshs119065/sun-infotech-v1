import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/* Customer display settings (8A + 8B).
   lite          : show the 2D Classic Shop instead of the 3D store (persisted)
   motion        : 'system' follows the device, 'reduce' always reduces motion (persisted)
   onboarded     : the controls help card was dismissed (persisted)
   showCustomers : show the NPC customers (persisted)
   mouseLean     : the view leans toward the mouse, desktop only (persisted, default OFF)
   invertLook    : false = drag right looks right (like normal games), true = reversed, also first person (persisted)
   headBob       : first-person head bob, never with Reduce motion (persisted, default OFF)
   footsteps     : soft footstep sound while walking (persisted, default OFF)
   sound         : ambient sound, always OFF on load (not persisted: browsers need a tap to start audio)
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
      invertLook: false,
      sound: false,
      headBob: false,
      footsteps: false,
      quality: 2,
      webglFailed: false,
      // Turning Lite off also clears a previous WebGL failure so the person can retry 3D
      setLite: (lite) => set(lite ? { lite } : { lite, webglFailed: false }),
      setMotion: (motion) => set({ motion }),
      setOnboarded: (onboarded) => set({ onboarded }),
      setShowCustomers: (showCustomers) => set({ showCustomers }),
      setMouseLean: (mouseLean) => set({ mouseLean }),
      setInvertLook: (invertLook) => set({ invertLook }),
      setSound: (sound) => set({ sound }),
      setHeadBob: (headBob) => set({ headBob }),
      setFootsteps: (footsteps) => set({ footsteps }),
      setQuality: (quality) => set((s) => (s.quality === quality ? s : { quality })),
      setWebglFailed: (webglFailed) => set({ webglFailed }),
    }),
    {
      name: 'technest-ui',
      version: 1,
      storage: createJSONStorage(() => safe),
      partialize: (s) => ({ lite: s.lite, motion: s.motion, onboarded: s.onboarded, showCustomers: s.showCustomers, mouseLean: s.mouseLean, invertLook: s.invertLook, headBob: s.headBob, footsteps: s.footsteps }),
    }
  )
)

export default useUiStore
