import { Suspense, lazy, useMemo } from 'react'
import useStoreData from '../hooks/useStoreData'
import { useUiStore } from '../store/uiStore'
import { hasWebGL } from '../lib/webgl'
import ErrorBoundary from '../components/ErrorBoundary'
import LoadingScreen from '../components/LoadingScreen'
import SEO from '../components/SEO'

// The heavy 3D bundle only loads when the 3D store is really used (never in Lite mode).
const Showroom = lazy(() => import('../scenes/Showroom'))
const ClassicShop = lazy(() => import('./ClassicShop'))

export default function Home() {
  const { settings, services, products, offers, loading, liveStatus } = useStoreData()
  const lite = useUiStore((s) => s.lite)
  const failed = useUiStore((s) => s.webglFailed)
  const webgl = useMemo(hasWebGL, [])

  const classicProps = { settings, services, products, offers, loading }
  const reason = !webgl ? 'nowebgl' : failed ? 'failed' : 'lite'
  const classic = lite || failed || !webgl

  return (
    <>
    <SEO settings={settings} />
    <Suspense fallback={<div className="fixed inset-0"><LoadingScreen pct={12} /></div>}>
      {classic ? (
        <ClassicShop {...classicProps} reason={reason} />
      ) : (
        <ErrorBoundary fallback={<ClassicShop {...classicProps} reason="failed" />}>
          <Showroom settings={settings} services={services} products={products} offers={offers} dataLoading={loading} liveStatus={liveStatus} />
        </ErrorBoundary>
      )}
    </Suspense>
    </>
  )
}
