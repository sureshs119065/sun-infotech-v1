// Short vibration on supported phones. Skipped when "Reduce motion" is on. Never throws.
export function tap(ms = 10) {
  try {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return
    if (document.documentElement.dataset.motion === 'reduce') return
    navigator.vibrate(ms)
  } catch {
    /* ignore */
  }
}
