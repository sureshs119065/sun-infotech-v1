import { useSyncExternalStore } from 'react'

const mq = (q) => window.matchMedia?.(q).matches ?? false

const read = () => {
  const w = window.innerWidth
  const h = window.innerHeight
  const coarse = mq('(pointer: coarse)')
  return {
    width: w,
    height: h,
    isMobile: w < 768,
    isPortrait: h > w,
    isMobilePortrait: w < 768 && h > w,
    isCoarse: coarse,
    // phones and touch devices render at a lower cost tier
    lowPower: w < 768 || coarse,
  }
}

// One shared, debounced (150 ms) snapshot for every component: a single listener, and the object
// identity only changes when a value really changed, so memoised consumers do not re-render.
let snap = typeof window === 'undefined' ? null : read()
const subs = new Set()
let timer = 0
let attached = false

const same = (a, b) => {
  for (const k in a) if (a[k] !== b[k]) return false
  return true
}
const onChange = () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    const next = read()
    if (same(snap, next)) return
    snap = next
    subs.forEach((f) => f())
  }, 150)
}
const subscribe = (f) => {
  subs.add(f)
  if (!attached) {
    attached = true
    window.addEventListener('resize', onChange)
    window.addEventListener('orientationchange', onChange)
  }
  return () => {
    subs.delete(f)
    if (!subs.size) {
      attached = false
      clearTimeout(timer)
      window.removeEventListener('resize', onChange)
      window.removeEventListener('orientationchange', onChange)
    }
  }
}
const getSnap = () => snap

// Tracks viewport size + orientation. Used for adaptive FOV, camera distance and quality.
export function useViewport() {
  return useSyncExternalStore(subscribe, getSnap, getSnap)
}

export default useViewport
