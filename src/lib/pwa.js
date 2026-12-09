/* 8C: service worker registration (production only) + install prompt. */
import { toast } from '../store/toastStore'

let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((l) => l())

export const canInstall = () => Boolean(deferred)
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)
export const onInstallChange = (fn) => (listeners.add(fn), () => listeners.delete(fn))

export async function promptInstall() {
  if (!deferred) return false
  const ev = deferred
  deferred = null
  notify()
  try {
    ev.prompt()
    const { outcome } = await ev.userChoice
    return outcome === 'accepted'
  } catch {
    return false
  }
}

export function initPwa() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
    toast.success('Sun Infotech installed')
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      const announce = (worker) => {
        if (!worker) return
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            toast.info('New version ready. Reload to update.', 8000)
            worker.postMessage('SKIP_WAITING')
          }
        })
      }
      if (reg.waiting && navigator.serviceWorker.controller) announce(reg.waiting)
      reg.addEventListener('updatefound', () => announce(reg.installing))
      // Check for a new deploy when the app returns to the foreground
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}))
    } catch (e) {
      console.warn('[sw] registration failed', e?.message || e)
    }
  })
}
