import { prefersReducedMotion } from '../lib/motion'
import { memo, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import ProductModel from './models/ProductModel'
import { MODEL_DIMENSIONS, modelKind } from './models/dimensions'
import { DISPLAY } from './carouselLayouts'

/* One product in a carousel. Position / scale / lean glide to the target slot (maath damping);
   the focused item idles with a gentle sway. Targets are read from slotsRef inside useFrame, so a
   focus change never re-renders the (heavy) models. */
const Model = memo(ProductModel)

const REDUCED = prefersReducedMotion

function CarouselItem({ product, slotsRef, appear, onSelect, setHover }) {
  const g = useRef()
  const spin = useRef()
  const hover = useRef(false)
  const pulse = useRef(0)
  const first = useRef(true)

  const kind = modelKind(product)
  const dim = MODEL_DIMENSIONS[kind]
  const s0 = DISPLAY[kind]
  // Constant initial transform (never re-applied by React): items start at their slot, or grow in when added live
  const init = useRef(null)
  if (!init.current) {
    const t = slotsRef.current.get(product.id)
    init.current = { pos: [t?.x ?? 0, t?.y ?? 0, t?.z ?? 0], scale: appear ? 0.001 : t?.scale || 0.001 }
  }

  // Live price / stock change -> a short pop so the owner's edit is visible in the room
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    pulse.current = 1
  }, [product.price, product.stock])

  useEffect(() => () => setHover(false), [setHover])

  useFrame((state, delta) => {
    const t = slotsRef.current.get(product.id)
    const grp = g.current
    if (!t || !grp) return
    const dt = Math.min(delta, 0.05)
    const reduced = REDUCED()
    const sm = reduced ? 0.01 : 0.3

    pulse.current = Math.max(0, pulse.current - dt * 1.6)
    const pop = 1 + (hover.current && !t.focused ? 0.06 : 0) + Math.sin(pulse.current * Math.PI) * 0.14
    const sc = t.scale * pop

    easing.damp3(grp.position, [t.x, t.y, t.z], sm, dt)
    easing.damp3(grp.scale, [sc, sc, sc], sm, dt)
    easing.damp(grp.rotation, 'x', t.rx, sm, dt)
    const sway = t.focused && !reduced ? Math.sin(state.clock.elapsedTime * 0.9) * 0.45 : 0
    easing.damp(spin.current.rotation, 'y', sway, 0.35, dt)
    grp.visible = grp.scale.x > 0.015 || sc > 0.015
  })

  // Hit area in local (unscaled) space: padded, with a minimum finger size of ~0.24m at display scale
  const hw = Math.max(dim.w * 1.15, 0.24 / s0)
  const hh = Math.max(dim.h * 1.1, 0.3 / s0)
  const hd = Math.max(dim.d * 1.2, 0.14 / s0)

  return (
    <group ref={g} position={init.current.pos} scale={init.current.scale} dispose={null}>
      <group ref={spin}>
        <Model product={product} />
      </group>
      <mesh
        position={[0, dim.h / 2, 0]}
        onClick={(e) => {
          if (e.delta > 6) return // it was a drag/orbit, not a tap
          e.stopPropagation()
          onSelect(product.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          hover.current = true
          setHover(true)
        }}
        onPointerOut={() => {
          hover.current = false
          setHover(false)
        }}
      >
        <boxGeometry args={[hw, hh, hd]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

export default memo(CarouselItem)
