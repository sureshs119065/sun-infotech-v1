import { useCompareStore, MAX_COMPARE } from '../store/compareStore'

/* Compare toggle shown in the product overlay. Up to 3 products; "View comparison" appears from 2. */
export default function CompareToggle({ productId }) {
  const ids = useCompareStore((s) => s.ids)
  const toggle = useCompareStore((s) => s.toggle)
  const openPanel = useCompareStore((s) => s.openPanel)
  const on = ids.includes(productId)
  const full = !on && ids.length >= MAX_COMPARE

  return (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={full}
        onClick={() => toggle(productId)}
        className={`min-h-tap inline-flex items-center gap-2 rounded-pill px-4 text-sm font-semibold border transition-colors disabled:opacity-40 ${
          on ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-ink/15 active:bg-ink/5'
        }`}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {on ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M12 5v14M5 12h14" />}
        </svg>
        Compare{ids.length ? ` (${ids.length}/${MAX_COMPARE})` : ''}
      </button>
      {full ? (
        <span className="text-xs text-ink/70">Max {MAX_COMPARE} products</span>
      ) : (
        ids.length >= 2 && (
          <button type="button" onClick={openPanel} className="text-sm font-semibold text-brand-dark hover:underline underline-offset-2">
            View comparison →
          </button>
        )
      )}
    </div>
  )
}
