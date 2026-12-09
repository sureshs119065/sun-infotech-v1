import { useCompareStore, MAX_COMPARE } from '../../store/compareStore'

// Floating "Compare (n/3)" pill while products are ticked in the list
export default function CompareBar() {
  const n = useCompareStore((s) => s.ids.length)
  const open = useCompareStore((s) => s.open)
  const openPanel = useCompareStore((s) => s.openPanel)
  if (!n || open) return null
  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label={`Open comparison, ${n} of ${MAX_COMPARE} products`}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] left-1/2 z-40 min-h-tap -translate-x-1/2 rounded-pill bg-ink px-5 text-sm font-bold text-white shadow-glass active:bg-ink/90 md:bottom-4"
    >
      Compare ({n}/{MAX_COMPARE}){n < 2 ? ' · add one more' : ' · view'}
    </button>
  )
}
