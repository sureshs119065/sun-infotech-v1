import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useWoodTexture } from './textures'
import { MOBILE_NICHE as N, MOBILE_SHELF_Y, MOBILE_COL_X } from './roomConfig'
import ZoneSign from './ZoneSign'
import { Furniture, MODELS } from './ShopModels'
import ZoneCarousel from './ZoneCarousel'

/* Zone 2: MOBILES. Recessed warm wood-paneled niche, three floating white shelves (3x3 phone grid)
   and an overhead sign. Zone-local frame. Phones sit in the 3x3 grid (a window over all phones,
   column by column) as a carousel (step 4C + 4D). */

const SLATS = 38

// Vertical wood slats as ONE instanced mesh (cheap: 1 draw call)
function Slats() {
  const ref = useRef()
  const slatW = N.width / SLATS
  const colors = useMemo(() => {
    const base = new THREE.Color('#8A5E3A')
    return Array.from({ length: SLATS }, () => base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08))
  }, [])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < SLATS; i++) {
      m.makeTranslation(-N.width / 2 + slatW * (i + 0.5), 0, 0)
      ref.current.setMatrixAt(i, m)
      ref.current.setColorAt(i, colors[i])
    }
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor.needsUpdate = true
  }, [colors, slatW])
  return (
    <instancedMesh
      ref={ref}
      args={[null, null, SLATS]}
      position={[0, N.bottom + N.board + N.height / 2, 0.02]}
      receiveShadow
    >
      <boxGeometry args={[slatW * 0.86, N.height, 0.03]} />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  )
}

// Code-made shapes: shown while the model loads or if it fails.
function WallShapes() {
  const walnut = useWoodTexture('walnut', [1.5, 1])
  const outerW = N.width + N.board * 2
  const outerH = N.height + N.board * 2
  const cy = N.bottom + outerH / 2
  const top = N.bottom + outerH
  const frame = <meshStandardMaterial map={walnut} color="#ffffff" roughness={0.6} />
  return (
    <>
      {/* Dark recess behind the slats */}
      <mesh position={[0, cy, 0.005]}>
        <boxGeometry args={[N.width, N.height, 0.01]} />
        <meshStandardMaterial color="#2b1d12" roughness={1} />
      </mesh>
      <Slats />

      {/* Niche frame boards protruding from the wall */}
      <mesh position={[0, top - N.board / 2, N.depth / 2]} castShadow receiveShadow>
        <boxGeometry args={[outerW, N.board, N.depth]} />
        {frame}
      </mesh>
      <mesh position={[0, N.bottom + N.board / 2, N.depth / 2]} castShadow receiveShadow>
        <boxGeometry args={[outerW, N.board, N.depth]} />
        {frame}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (N.width / 2 + N.board / 2), cy, N.depth / 2]} castShadow receiveShadow>
          <boxGeometry args={[N.board, N.height, N.depth]} />
          {frame}
        </mesh>
      ))}

      {/* Floating white shelves with LED underglow */}
      {MOBILE_SHELF_Y.map((y) => (
        <group key={y}>
          <mesh position={[0, y - 0.025, 0.21]} castShadow receiveShadow>
            <boxGeometry args={[N.width - 0.2, 0.05, 0.38]} />
            <meshStandardMaterial color="#FAF8F4" roughness={0.5} />
          </mesh>
          <mesh position={[0, y - 0.055, 0.38]}>
            <boxGeometry args={[N.width - 0.4, 0.01, 0.015]} />
            <meshStandardMaterial color="#fff" emissive="#FFD9A0" emissiveIntensity={2} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}

export default function MobileZone({ label, products = [] }) {
  return (
    <group>
      <Furniture file={MODELS.mobileWall} fallback={<WallShapes />} />

      <ZoneCarousel zone="mobiles" products={products} />

      <ZoneSign label={label} icon="mobiles" position={[0, 3.78, 0.62]} />
    </group>
  )
}
