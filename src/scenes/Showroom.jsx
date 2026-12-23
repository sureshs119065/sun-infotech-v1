import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useProgress } from '@react-three/drei'
import { AnimatePresence, motion } from 'framer-motion'
import Room from './Room'
import Zones from './Zones'
import OfferStands from './OfferStands'
import Decor from './Decor'
import StaticMerge from './perf/StaticMerge'
import FrameGovernor from './perf/FrameGovernor'
import ColorLights from './ColorLights'
import StoreGuide from './StoreGuide'
import Atmosphere from './Atmosphere'
import LocalEnv from './LocalEnv'
import { TierController, StableFrames, startTier, startDpr } from './perf/quality'
import { PerfProbe, PerfOverlay } from './perf/PerfStats'
import CameraRig from './CameraRig'
import Player from './characters/Player'
import Npcs from './characters/Npcs'
import { CrosshairProbe, CrosshairHud } from './Crosshair'
import PointerLook from '../components/PointerLook'
import Joystick from '../components/Joystick'
import Minimap from '../components/Minimap'
import ViewControls from '../components/ViewControls'
import { usePlayerStore, dragState } from '../store/playerStore'
import { STORE_POSE, fovFor } from './cameraPoses'
import StoreHeader from '../components/StoreHeader'
import Navbar from '../components/Navbar'
import BackButton from '../components/BackButton'
import ZoneLabel from '../components/ZoneLabel'
import FocusLabel from '../components/FocusLabel'
import ProductOverlay from '../components/ProductOverlay'
import CompareChip from '../components/CompareChip'
import ComparePanel from '../components/ComparePanel'
import ProductActions from '../components/ProductActions'
import CartDrawer from '../components/CartDrawer'
import ServicePanel from '../components/ServicePanel'
import OfferPanel from '../components/OfferPanel'
import OfferChip from '../components/OfferChip'
import Toaster from '../components/Toaster'
import { toast } from '../store/toastStore'
import useProductDeepLink from '../hooks/useProductDeepLink'
import AnnouncementBanner from '../components/AnnouncementBanner'
import ErrorBoundary from '../components/ErrorBoundary'
import useViewport from '../hooks/useViewport'
import { COLORS, ZONE_STANDS, COLLIDERS, DRAG_THRESHOLD } from './roomConfig'
import { useCameraStore } from '../store/cameraStore'
import { prefersReducedMotion } from '../lib/motion'
import LoadingScreen from '../components/LoadingScreen'
import SettingsMenu from '../components/SettingsMenu'
import ViewSwitch from '../components/ViewSwitch'
import OnboardingHint from '../components/OnboardingHint'
import { Announcer, SkipLink, useShortcuts } from '../components/A11y'
import { useUiStore } from '../store/uiStore'
import useAmbient from '../hooks/useAmbient'

const RING_GEO = new THREE.RingGeometry(0.55, 0.66, 40) // shared by the 4 rings
const STANDS = Object.entries(ZONE_STANDS)

// Subtle green floor ring at each zone stand point: faint within ~4 m, brighter (soft pulse) when the zone can be entered.
// A ring is only drawn while visible, so there is no extra draw call away from the zones (at most 1 near a stand).
function ZoneRings() {
  const meshes = useRef([])
  const mats = useMemo(
    () => STANDS.map(() => new THREE.MeshBasicMaterial({ color: COLORS.green, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
    []
  )
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const ps = usePlayerStore.getState()
    const on = useCameraStore.getState().mode === 'store' && ps.intro === 'done'
    const calm = prefersReducedMotion()
    for (let i = 0; i < STANDS.length; i++) {
      const [zone, p] = STANDS[i]
      const d = Math.hypot(ps.motion.x - p.x, ps.motion.z - p.z)
      let target = on ? Math.min(1, Math.max(0, (4 - d) / 2.5)) * 0.3 : 0
      if (on && ps.nearZone === zone) target = 0.7 + (calm ? 0 : Math.sin(state.clock.elapsedTime * 3) * 0.1)
      const m = mats[i]
      m.opacity += (target - m.opacity) * Math.min(1, dt * 6)
      const mesh = meshes.current[i]
      if (mesh) mesh.visible = m.opacity > 0.01
    }
  })
  return STANDS.map(([zone, p], i) => (
    <mesh key={zone} ref={(el) => (meshes.current[i] = el)} geometry={RING_GEO} material={mats[i]} position={[p.x, 0.03, p.z]} rotation-x={-Math.PI / 2} visible={false} renderOrder={1} />
  ))
}

// Click / tap a zone's furniture in the store: the customer walks there and enters on arrival.
// Invisible boxes (material not drawn: no draw calls) over each zone's collider, active in store mode only.
const HIT_ZONES = ['laptops', 'mobiles', 'accessories', 'services'].map((zone, i) => {
  const [x0, z0, x1, z1] = COLLIDERS[i]
  return { zone, pos: [(x0 + x1) / 2, 1.5, (z0 + z1) / 2], size: [x1 - x0, 3, z1 - z0] }
})
function ZoneHits() {
  const inStore = useCameraStore((s) => s.mode === 'store')
  const intro = usePlayerStore((s) => s.intro)
  if (!inStore || intro !== 'done') return null
  return HIT_ZONES.map(({ zone, pos, size }) => (
    <mesh
      key={zone}
      position={pos}
      userData={{ zone }}
      onClick={(e) => {
        if (e.delta > DRAG_THRESHOLD || dragState.active || performance.now() < dragState.until) return
        if (useCameraStore.getState().mode !== 'store') return // a product click ahead of this already took over
        usePlayerStore.getState().walkToZone(zone)
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <boxGeometry args={size} />
      <meshBasicMaterial visible={false} />
    </mesh>
  ))
}

// Hover raycasts at most ~30 times a second
function throttlePointer(events) {
  const move = events.handlers?.onPointerMove
  const target = events.connected
  if (!move || !target) return
  let last = 0
  events.disconnect()
  events.handlers.onPointerMove = (e) => {
    if (e.timeStamp - last < 33) return
    last = e.timeStamp
    move(e)
  }
  events.connect(target)
}

const ShowroomFx = lazy(() => import('./ShowroomFx')) // postprocessing downloads on the high tier only
/* Shop lighting: neutral white ceiling fill + ONE shadow-casting light. Everything else that glows is emissive.
   Shadow map: 1024 (512 on phones), none on the lowest tier. It is redrawn only on request (StaticShadows,
   model loads, gliding products), never every frame. */
function Lights({ quality, lowPower }) {
  const size = lowPower ? 512 : 1024
  return (
    <>
      {/* the lowest tier has no environment map, so the fill makes up for it */}
      <hemisphereLight args={['#F7F9FF', '#BFBAB2', quality > 0 ? 1.1 : 1.6]} />
      <directionalLight
        color="#FFF9F2"
        intensity={1.7}
        position={[3, 9, 3]} // high up, so shadows stay short like under ceiling panels
        castShadow={quality > 0}
        shadow-mapSize={[size, size]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10.5}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  )
}

// Shadows are rendered ONCE (and again only when the scene content changes), not every frame.
// Moving characters are tagged by the "dynamic-chars" group: they stop casting real shadows (they use BlobShadow).
function StaticShadows({ quality, rebake }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    return () => { gl.shadowMap.autoUpdate = true }
  }, [gl])
  useEffect(() => {
    if (!quality) return
    const bake = () => {
      scene.getObjectByName('dynamic-chars')?.traverse((o) => { if (o.isMesh && o.castShadow) o.castShadow = false })
      gl.shadowMap.needsUpdate = true
    }
    const ids = [300, 1500, 4000].map((ms) => setTimeout(bake, ms))
    return () => ids.forEach(clearTimeout)
  }, [gl, scene, quality, rebake])
  return null
}

// Local environment (no CDN). If it ever fails, the scene still works with plain lights.
function SafeEnvironment({ lowPower }) {
  return (
    <ErrorBoundary>
      <LocalEnv intensity={0.6} resolution={lowPower ? 64 : 128} />
    </ErrorBoundary>
  )
}

function Loader({ ready, warming, onHidden }) {
  const { active, progress } = useProgress()
  const setLite = useUiStore((s) => s.setLite)
  const [hide, setHide] = useState(false)
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    if (!ready || active) return
    const t = setTimeout(() => setHide(true), 450)
    return () => clearTimeout(t)
  }, [ready, active])

  // Never get stuck if an optional asset fails to load; offer Lite mode on slow devices
  useEffect(() => {
    const a = setTimeout(() => setSlow(true), 6000)
    const b = setTimeout(() => setHide(true), 12000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])

  const pct = ready && !active ? 100 : Math.max(8, Math.round(progress))

  return (
    <AnimatePresence onExitComplete={onHidden}>
      {!hide && (
        <motion.div key="loader" className="fixed inset-0 z-50" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <LoadingScreen pct={pct} showLite={slow} onLite={() => setLite(true)} note={warming && !active ? 'Warming up the store…' : ''} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function Showroom({ settings, services, products = [], offers = [], dataLoading = false, liveStatus = 'off' }) {
  const { width, height, isMobile, isMobilePortrait, lowPower } = useViewport()
  const quality = useUiStore((s) => s.quality)
  const setQuality = useUiStore((s) => s.setQuality)
  const first = useRef(null) // start tier + resolution are decided once per mount
  if (first.current === null) {
    const t = startTier(lowPower)
    first.current = { tier: t, dpr: [0.5, startDpr(lowPower, t)] }
  }
  const [ready, setReady] = useState(false)
  const [stable, setStable] = useState(false) // 24 smooth frames in a row: only then is the loading screen lifted
  const qualityMode = useUiStore((s) => s.qualityMode)
  const [introDone, setIntroDone] = useState(false)
  useAmbient()
  useShortcuts(settings)
  const maxQuality = lowPower ? 1 : 2 // phones never go above the medium tier
  useEffect(() => { const m = useUiStore.getState().qualityMode; setQuality(Math.min(maxQuality, m === 'auto' ? first.current.tier : m)) }, [setQuality]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (qualityMode !== 'auto') setQuality(Math.min(maxQuality, qualityMode)) }, [qualityMode, maxQuality, setQuality]) // Settings > Quality pins the tier
  useEffect(() => { if (useUiStore.getState().quality > maxQuality) setQuality(maxQuality) }, [maxQuality, setQuality])
  useProductDeepLink(products, !dataLoading)
  const wasOffline = useRef(false)

  // Realtime connection feedback: tell the customer when live prices pause and when they are back
  useEffect(() => {
    if (liveStatus === 'offline') {
      wasOffline.current = true
      toast.error('Live updates paused. Reconnecting…')
    } else if (liveStatus === 'live' && wasOffline.current) {
      wasOffline.current = false
      toast.success('Back online, prices are live')
    }
  }, [liveStatus])

  const start = STORE_POSE[isMobilePortrait ? 'mobile' : 'desktop']
  const fov = fovFor(width, height)

  return (
    <div
      data-tn-store
      className="fixed inset-0 overflow-hidden bg-offwhite"
      style={{ height: '100dvh' }}
      role="region"
      aria-label="Interactive 3D store. Use the navigation bar, or keys 1 to 4 to visit a zone and 0 for the whole store."
    >
      <SkipLink />
      <Canvas
        shadows
        dpr={first.current.dpr} // adapted at runtime by TierController
        camera={{ fov, position: start.pos, near: 0.1, far: 30 }}
        gl={{ antialias: !lowPower, alpha: false, stencil: false, powerPreference: lowPower ? 'default' : 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
        onCreated={({ gl, events }) => {
          setReady(true)
          throttlePointer(events)
          // If the GPU drops the context, fall back to the Classic Shop instead of a blank screen
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            useUiStore.getState().setWebglFailed(true)
          })
        }}
        style={{ touchAction: 'none' }}
      >
        <TierController maxTier={maxQuality} lowPower={lowPower} />
        <StableFrames onStable={() => setStable(true)} />
        <StaticShadows quality={quality} rebake={`${products.length}-${offers.length}`} />
        {import.meta.env.DEV && <PerfProbe />}
        <color attach="background" args={[COLORS.offwhite]} />
        <fog attach="fog" args={[COLORS.offwhite, 10, 24]} />
        <Lights quality={quality} lowPower={lowPower} />
        {!lowPower && quality >= 2 && (
          <Suspense fallback={null}>
            <ShowroomFx quality={quality} />
          </Suspense>
        )}
        {quality > 0 && <SafeEnvironment lowPower={lowPower} />}
        <FrameGovernor lowPower={lowPower} />
        <StaticMerge>
          <Room />
          <Decor />
        </StaticMerge>
        <StaticMerge>
          <ColorLights />
        </StaticMerge>
        <StoreGuide mobile={lowPower} quality={quality} settings={settings} />
        {!lowPower && quality >= 2 && <Atmosphere />}
        <Zones settings={settings} services={services} products={products} />
        <OfferStands offers={offers} />
        <group name="dynamic-chars">
          <Player />
          <Npcs />
        </group>
        <ZoneRings />
        <ZoneHits />
        <CrosshairProbe />

        {/* Limits (distance, polar, pan) are set by CameraRig, which also drives zone moves */}
        <OrbitControls
          makeDefault
          enabled={false}
          target={start.target}
          enableDamping
          dampingFactor={0.06}
          rotateSpeed={0.6}
          screenSpacePanning={false}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        />
        <CameraRig mobilePortrait={isMobilePortrait} isMobile={isMobile} fov={fov} />
      </Canvas>

      <div className="pointer-events-none fixed inset-0 z-10 vignette" aria-hidden="true" />
      <StoreHeader name={settings?.store_name || 'Sun Infotech'} />
      <BackButton />
      <div data-tn-announce style={{ display: 'contents' }}>
        <AnnouncementBanner text={settings?.announcement} />
      </div>
      <ZoneLabel settings={settings} />
      <FocusLabel products={products} />
      <OfferChip offers={offers} />
      <CompareChip />
      <ProductOverlay
        products={products}
        actions={(p, sel) => <ProductActions product={p} selection={sel} settings={settings} />}
      />
      <Navbar settings={settings} />
      <Joystick />
      <PointerLook />
      <CrosshairHud />
      <Minimap settings={settings} />
      <ViewControls />
      <ComparePanel products={products} />
      <ServicePanel services={services} settings={settings} />
      <OfferPanel offers={offers} settings={settings} />
      <CartDrawer products={products} settings={settings} />
      <SettingsMenu variant="3d" />
      <ViewSwitch variant="3d" />
      <OnboardingHint show={introDone} />
      <Announcer products={products} settings={settings} />
      <Toaster />
      {import.meta.env.DEV && <PerfOverlay />}
      <Loader ready={ready && !dataLoading && stable} warming={ready && !dataLoading && !stable} onHidden={() => { setIntroDone(true); usePlayerStore.getState().startIntro() }} />
    </div>
  )
}
