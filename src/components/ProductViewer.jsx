import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { easing } from 'maath'
import ProductModel from '../scenes/models/ProductModel'
import { MODEL_DIMENSIONS, modelKind } from '../scenes/models/dimensions'

/* Multi-angle viewer. With uploaded photos (product.images) the views are the photos; otherwise the
   procedural 3D model is turned in 10 steps (36 degrees each). Drag to rotate, arrows, thumbnails
   (3D thumbnails are captured from the model itself). Caption: "3 of 10 · drag or pick a view to turn". */
const STEPS = 10
const TAU = Math.PI * 2
const BG = '#ECE8E1'
const mod = (n, m) => ((n % m) + m) % m

function Rig({ kind }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  useEffect(() => {
    const d = MODEL_DIMENSIONS[kind]
    const aspect = size.width / Math.max(size.height, 1)
    const r = Math.hypot(d.w, d.d) / 2
    const fit = Math.max(d.h * 1.45, (2 * r * 1.25) / aspect)
    const dist = fit / (2 * Math.tan((camera.fov * Math.PI) / 360))
    camera.position.set(0, d.h * 0.62, dist)
    camera.lookAt(0, d.h * 0.46, 0)
    camera.updateProjectionMatrix()
  }, [camera, kind, size.width, size.height])
  return null
}

function Turntable({ product, targetRef, groupRef }) {
  useFrame((_, dt) => {
    if (groupRef.current) easing.damp(groupRef.current.rotation, 'y', targetRef.current, 0.2, Math.min(dt, 0.05))
  })
  return (
    <group ref={groupRef}>
      <ProductModel product={product} />
    </group>
  )
}

// Renders the model at every step once it has settled and hands back small data-URL thumbnails
function Capture({ groupRef, onDone }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const g = groupRef.current
        const src = gl.domElement
        const out = document.createElement('canvas')
        out.width = out.height = 112
        const ctx = out.getContext('2d')
        const side = Math.min(src.width, src.height)
        const prev = g.rotation.y
        const urls = []
        for (let i = 0; i < STEPS; i++) {
          g.rotation.y = (i * TAU) / STEPS
          gl.render(scene, camera)
          ctx.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 112, 112)
          urls.push(out.toDataURL('image/jpeg', 0.8))
        }
        g.rotation.y = prev
        gl.render(scene, camera)
        onDone(urls)
      } catch {
        onDone(null)
      }
    }, 1200)
    return () => clearTimeout(t)
  }, [gl, scene, camera, groupRef, onDone])
  return null
}

const Arrow = ({ dir, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className={`absolute top-1/2 -translate-y-1/2 ${dir === 'left' ? 'left-2' : 'right-2'} glass-pill tap text-ink/80 z-10`}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  </button>
)

export default function ProductViewer({ product, className = '' }) {
  const photos = product.images?.length ? product.images : null
  const count = photos ? photos.length : STEPS
  const kind = modelKind(product)

  const [view, setView] = useState(0)
  const [thumbs, setThumbs] = useState(null)
  const target = useRef(0)
  const group = useRef()
  const drag = useRef(null)
  const viewRef = useRef(0)
  viewRef.current = view

  const goTo = useCallback(
    (i) => {
      const next = mod(i, count)
      if (!photos) {
        const base = (next * TAU) / STEPS
        target.current = base + Math.round((target.current - base) / TAU) * TAU // shortest way round
      }
      setView(next)
    },
    [count, photos]
  )

  const onDown = (e) => {
    drag.current = { x: e.clientX }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    if (!drag.current) return
    const dx = e.clientX - drag.current.x
    if (photos) {
      if (Math.abs(dx) > 36) {
        goTo(viewRef.current + (dx < 0 ? 1 : -1))
        drag.current.x = e.clientX
      }
    } else {
      target.current -= dx * 0.012
      drag.current.x = e.clientX
      const idx = mod(Math.round(target.current / ((TAU) / STEPS)), STEPS)
      if (idx !== viewRef.current) setView(idx)
    }
  }
  const onUp = () => (drag.current = null)
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') (e.preventDefault(), goTo(view - 1))
    else if (e.key === 'ArrowRight') (e.preventDefault(), goTo(view + 1))
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div
        className="relative flex-1 min-h-[200px] rounded-3xl overflow-hidden cursor-grab active:cursor-grabbing outline-offset-2"
        style={{ background: BG, touchAction: 'pan-y' }}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${product.name} views, use left and right arrow keys to turn`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        {photos ? (
          <img src={photos[view]} alt={`${product.name}, view ${view + 1} of ${count}`} draggable={false} className="absolute inset-0 w-full h-full object-contain select-none" />
        ) : (
          <Canvas dpr={[1, 1.5]} camera={{ fov: 32, near: 0.01, far: 20 }} gl={{ antialias: true }} style={{ touchAction: 'pan-y' }}>
            <color attach="background" args={[BG]} />
            <ambientLight intensity={1.1} />
            <hemisphereLight args={['#FFF8EE', '#CFC6B6', 0.9]} />
            <directionalLight position={[2, 3, 3]} intensity={2.2} color="#FFE9CC" />
            <directionalLight position={[-3, 1.5, -2]} intensity={0.8} />
            <Rig kind={kind} />
            <Turntable product={product} targetRef={target} groupRef={group} />
            <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={Math.max(MODEL_DIMENSIONS[kind].w, MODEL_DIMENSIONS[kind].h) * 3} blur={2.4} far={0.6} />
            <Capture key={product.id + (product.model_url || '')} groupRef={group} onDone={setThumbs} />
          </Canvas>
        )}
        <Arrow dir="left" label="Previous view" onClick={() => goTo(view - 1)} />
        <Arrow dir="right" label="Next view" onClick={() => goTo(view + 1)} />
      </div>

      <p className="text-center text-xs text-ink/70" aria-live="polite">
        {view + 1} of {count} · drag or pick a view to turn
      </p>

      <div className="flex gap-2 overflow-x-auto no-scrollbar snap-x px-1 pb-1" role="tablist" aria-label="Views">
        {Array.from({ length: count }, (_, i) => {
          const src = photos ? photos[i] : thumbs?.[i]
          const on = i === view
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={on}
              aria-label={`View ${i + 1} of ${count}`}
              onClick={() => goTo(i)}
              className={`snap-center shrink-0 w-12 h-12 min-h-tap rounded-xl overflow-hidden grid place-items-center text-xs font-semibold bg-beige/60 ${on ? 'ring-2 ring-ink' : 'ring-1 ring-ink/10 opacity-80'}`}
            >
              {src ? <img src={src} alt="" draggable={false} className="w-full h-full object-cover" /> : i + 1}
            </button>
          )
        })}
      </div>
    </div>
  )
}
