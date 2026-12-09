import { useUiStore } from '../store/uiStore'

// True when the device asks for reduced motion OR the customer turned "Reduce motion" on.
// Cheap enough to call every frame (the device flag is cached and kept in sync).
let system = false
if (typeof window !== 'undefined' && window.matchMedia) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  system = mq.matches
  mq.addEventListener?.('change', (e) => { system = e.matches })
}
export const systemPrefersReducedMotion = () => system
export const prefersReducedMotion = () => system || useUiStore.getState().motion === 'reduce'
