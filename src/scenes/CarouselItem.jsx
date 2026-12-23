import { requestShadow } from './perf/quality'
import { prefersReducedMotion } from '../lib/motion'
import { memo, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import { useCameraStore } from '../store/cameraStore'
import * as THREE from 'three'
import ProductModel from './models/ProductModel'
import LowModel from './models/LowModel'
import { MODEL_DIMENSIONS, modelKind } from './models/dimensions'
import { DISPLAY } from './carouselLayouts'

/* One product in a carousel. Position / scale / lean glide to the target slot (maath damping);
   the focused item idles with a gentle sway. Targets are read from slotsRef inside useFrame, so a
   focus change never re-renders the (heavy) models. */
const Model = memo(ProductModel)

const REDUCED = prefersReducedMotion
const LOD_NEAR = 6 // metres from the camera: detailed model inside, simple model outside (with hysteresis)
const LOD_FAR = 7.2
const TWO_PI = Math.PI * 2
const _wp = new THREE.Vector3()

function CarouselItem({ product, zone, registry, slotsRef, appear, onSelect, setHover }) {
  const g = useRef()
  const detail = useRef()
  const low = useRef()
  const near = useRef(false) // starts as the simple model
  const [loadModel, setLoadModel] = useState(false) // detailed model (and its file) only once the customer is close
  const skipped = useRef(0)
  const tick = useRef(Math.floor(Math.random() * 8))
  const entry = useRef({ g: null, hl: 0.25 })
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
  useEffect(() => {
    entry.current.g = g.current
    registry.current.set(product.id, entry.current)
    return () => registry.current.delete(product.id)
  }, [registry, product.id])

  useFrame((state, delta) => {
    const t = slotsRef.current.get(product.id)
    const grp = g.current
    if (!t || !grp) return
    // far zone that is not open: update every 6th frame
    if (!near.current && !t.focused && useCameraStore.getState().mode !== zone && ++skipped.current % 6) return
    const dt = Math.min(delta, 0.05)
    const reduced = REDUCED()
    const sm = reduced ? 0.01 : 0.3

    pulse.current = Math.max(0, pulse.current - dt * 1.6)
    const pop = 1 + (hover.current && !t.focused ? 0.06 : 0) + Math.sin(pulse.current * Math.PI) * 0.14
    const sc = t.scale * pop

    const px = grp.position.x
    easing.damp3(grp.position, [t.x, t.y, t.z], sm, dt)
    // gliding products move their shadows: redraw the map only while that happens
    if (near.current && Math.abs(grp.position.x - px) > 0.0005) requestShadow(state.gl)
    easing.damp3(grp.scale, [sc, sc, sc], sm, dt)
    easing.damp(grp.rotation, 'x', t.rx, sm, dt)
    // Slow turntable: only the focused item, only while the camera is in its own zone; others (and Reduce motion) settle to the front
    const mode = useCameraStore.getState().mode
    const spinning = t.focused && !reduced && mode === zone
    const ry = spin.current.rotation
    if (spinning) ry.y += dt * 0.42
    else easing.damp(ry, 'y', Math.round(ry.y / TWO_PI) * TWO_PI, 0.3, dt)
    // Smooth highlight under the product: idle < hover < focus (read by Pedestals)
    const hlTarget = mode === 'store' ? 0.2 : t.focused ? 1 : hover.current ? 0.7 : 0.26
    easing.damp(entry.current, 'hl', hlTarget, 0.18, dt)
    grp.visible = grp.scale.x > 0.015 || sc > 0.015

    // Distance LOD (checked every 8th frame per item): simple model far away, detailed model close
    if (grp.visible && ++tick.current % 8 === 0 && detail.current) {
      grp.getWorldPosition(_wp)
      const d = _wp.distanceTo(state.camera.position)
      // focus alone must not count: each zone has a focused item even while the customer is across the room
      const wantNear = mode === zone || (near.current ? d < LOD_FAR : d < LOD_NEAR)
      if (wantNear && !loadModel) setLoadModel(true)
      if (wantNear !== near.current) {
        near.current = wantNear
        detail.current.visible = wantNear
        low.current.visible = !wantNear
        state.gl.shadowMap.needsUpdate = true
      }
    }
  })

  // Hit area in local (unscaled) space: padded, with a minimum finger size of ~0.24m at display scale
  const hw = Math.max(dim.w * 1.15, 0.24 / s0)
  const hh = Math.max(dim.h * 1.1, 0.3 / s0)
  const hd = Math.max(dim.d * 1.2, 0.14 / s0)

  return (
    <group ref={g} position={init.current.pos} scale={init.current.scale} dispose={null}>
      <group ref={spin}>
        <group ref={detail} visible={false}>
          {loadModel && <Model product={product} />}
        </group>
        <group ref={low}>
          <LowModel kind={kind} colorway={product.colorway} image={product.images?.[0]} seed={product.id || product.name} />
        </group>
      </group>
      <mesh
        userData={{ product: { id: product.id, zone, name: product.name } }}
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
