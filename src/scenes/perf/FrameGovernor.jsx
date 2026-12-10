import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useCameraStore } from '../../store/cameraStore'
import { useUiStore } from '../../store/uiStore'
import { tierState } from './quality'

const EVENTS = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchmove']

// Full rate while in use; 30 fps in an idle zone / product view; 45 fps cap on slow low-power devices; stopped when hidden.
export default function FrameGovernor({ lowPower }) {
  const set = useThree((s) => s.set)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let raf = 0, last = 0, active = performance.now(), loop = 'always'
    const wake = () => (active = performance.now())
    const apply = (next) => {
      if (next === loop) return
      loop = next
      set({ frameloop: next })
    }
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const idle = useCameraStore.getState().mode !== 'store' && now - active > 2000
      const slow = lowPower && useUiStore.getState().quality === 0 && (tierState.capped || tierState.ms > 24)
      const fps = idle ? 30 : slow ? 45 : 0
      tierState.capped = fps > 0
      if (document.hidden) return apply('never')
      apply(fps ? 'demand' : 'always')
      if (fps && now - last >= 1000 / fps - 2) { last = now; invalidate() }
    }
    const vis = () => (document.hidden ? apply('never') : (wake(), apply('always')))
    EVENTS.forEach((e) => window.addEventListener(e, wake, { passive: true }))
    document.addEventListener('visibilitychange', vis)
    const unsub = useCameraStore.subscribe(wake)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      EVENTS.forEach((e) => window.removeEventListener(e, wake))
      document.removeEventListener('visibilitychange', vis)
      unsub()
      tierState.capped = false
      set({ frameloop: 'always' })
    }
  }, [set, invalidate, lowPower])
  return null
}
