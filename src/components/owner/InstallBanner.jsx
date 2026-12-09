import { useState } from 'react'
import useInstallPrompt from '../../hooks/useInstallPrompt'
import { isStandalone } from '../../lib/pwa'

const KEY = 'technest-owner-install-dismissed'
const read = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
const isIos = () => typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream

/* 8C: Add-to-Home-Screen prompt for the owner panel. Android/desktop Chrome: one-tap install.
   iOS Safari has no install API, so it shows the Share -> Add to Home Screen steps. Dismissible. */
export default function InstallBanner() {
  const { available, install } = useInstallPrompt()
  const [hidden, setHidden] = useState(read)
  const ios = isIos()
  if (hidden || isStandalone() || (!available && !ios)) return null

  const dismiss = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* private mode */ }
    setHidden(true)
  }

  return (
    <div role="region" aria-label="Install the owner app" className="shrink-0 border-t border-ink/10 bg-white px-4 py-2 md:hidden">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-xs leading-snug text-ink/80">
          {available ? 'Add Sun Infotech to your home screen for one-tap access.' : 'Install: tap Share, then "Add to Home Screen".'}
        </p>
        {available && (
          <button type="button" onClick={async () => { await install(); dismiss() }} className="min-h-tap shrink-0 rounded-pill bg-ink px-4 text-sm font-semibold text-white">
            Install
          </button>
        )}
        <button type="button" onClick={dismiss} aria-label="Dismiss" className="tap shrink-0 text-ink/70">✕</button>
      </div>
    </div>
  )
}
