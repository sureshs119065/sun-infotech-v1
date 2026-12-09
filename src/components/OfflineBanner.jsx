import useOnline from '../hooks/useOnline'

// Slim notice at the top while the device is offline. Live prices and stock may be out of date.
export default function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[90] bg-ink px-4 text-center text-xs font-semibold text-white"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 0.375rem)', paddingBottom: '0.375rem' }}
    >
      You are offline. Prices and stock may be out of date.
    </div>
  )
}
