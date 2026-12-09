import { useUiStore } from '../store/uiStore'

// One-tap switch between the 3D store and the 2D (Lite) shop. Shown on both pages.
// variant "3d": floating under the settings button | "classic": inline in the header.
export default function ViewSwitch({ variant = '3d', can3d = true }) {
  const setLite = useUiStore((s) => s.setLite)
  const is3d = variant === '3d'
  if (!is3d && !can3d) return null
  const label = is3d ? 'Switch to 2D shop' : 'Switch to 3D store'
  const btn = (
    <button
      type="button"
      onClick={() => setLite(is3d)}
      aria-label={label}
      title={label}
      className={`${is3d ? 'glass-pill' : 'border border-ink/15 bg-white'} vs-btn inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-sm font-extrabold text-ink active:scale-95`}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 7h11l-3-3M17 17H6l3 3" />
      </svg>
      <span>{is3d ? '2D' : '3D'}</span>
    </button>
  )
  if (!is3d) return btn
  return (
    <div className="fixed z-40" style={{ top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 3.1rem)', right: 'max(env(safe-area-inset-right), 0.75rem)' }}>
      {btn}
    </div>
  )
}
