import { Suspense, lazy, useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { useUiStore } from './store/uiStore'
import { Routes, Route } from 'react-router-dom'
import OwnerGuard from './components/OwnerGuard.jsx'
import OfflineBanner from './components/OfflineBanner.jsx'
import { RobotsMeta } from './components/SEO.jsx'
import LoadingScreen from './components/LoadingScreen.jsx'

// Pages are lazy so the heavy 3D bundle only loads on "/"
const Home = lazy(() => import('./pages/Home.jsx'))
const ProductPage = lazy(() => import('./pages/ProductPage.jsx'))
const OwnerLogin = lazy(() => import('./pages/OwnerLogin.jsx'))
const OwnerPanel = lazy(() => import('./pages/OwnerPanel.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const DevModels = import.meta.env.DEV ? lazy(() => import('./pages/DevModels.jsx')) : null

function Fallback() {
  return (
    <div className="h-screen-dvh">
      <LoadingScreen pct={12} />
    </div>
  )
}

// Applies the in-app "Reduce motion" setting to framer-motion and CSS
function MotionRoot({ children }) {
  const motion = useUiStore((s) => s.motion)
  useEffect(() => {
    document.documentElement.dataset.motion = motion === 'reduce' ? 'reduce' : 'system'
  }, [motion])
  return <MotionConfig reducedMotion={motion === 'reduce' ? 'always' : 'user'}>{children}</MotionConfig>
}

export default function App() {
  return (
    <MotionRoot>
    <OfflineBanner />
    <RobotsMeta />
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/product/:id" element={<ProductPage />} />
        <Route path="/owner/login" element={<OwnerLogin />} />
        <Route
          path="/owner/*"
          element={
            <OwnerGuard>
              <OwnerPanel />
            </OwnerGuard>
          }
        />
        {DevModels && <Route path="/dev/models" element={<DevModels />} />}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    </MotionRoot>
  )
}
