import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useWoodTexture } from './textures'
import { ACC_UNIT as U, ACC_HOOKS, hookSlot } from './roomConfig'
import ZoneSign from './ZoneSign'
import { Furniture, MODELS } from './ShopModels'
import ZoneCarousel from './ZoneCarousel'

/* Zone 3: ACCESSORIES. Wooden cubby unit (4x3) with a rail of wall hooks above. Zone-local. Headphones hang on the hooks, watches and
   power banks stand in the cubbies (step 4C + 4D). */

// The model's shelf floors are at 0.08 / 0.683 / 1.287 m; stretch and lift only the cubby unit
// so they meet cubbySlot() (0.16 / 0.78 / 1.40). The hook rail already matches.
const unitOrRail = (name) => (/^(Hook|Peg)/.test(name) ? 'rail' : 'unit')
const UNIT_FIT = { unit: { position: [0, 0.078, 0], scale: [1, 1.027, 1] } }

function Hooks() {
  const stem = useRef()
  const tip = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < ACC_HOOKS.count; i++) {
      const [x, y] = hookSlot(i)
      m.makeTranslation(x, y - 0.02, 0.1)
      stem.current.setMatrixAt(i, m)
      m.makeTranslation(x, y + 0.01, 0.2)
      tip.current.setMatrixAt(i, m)
    }
    stem.current.instanceMatrix.needsUpdate = true
    tip.current.instanceMatrix.needsUpdate = true
  }, [])
  const mat = <meshStandardMaterial color="#1a1a1a" roughness={0.4} metalness={0.4} />
  return (
    <>
      <instancedMesh ref={stem} args={[null, null, ACC_HOOKS.count]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 8]} />
        {mat}
      </instancedMesh>
      <instancedMesh ref={tip} args={[null, null, ACC_HOOKS.count]} castShadow>
        <sphereGeometry args={[0.022, 8, 8]} />
        {mat}
      </instancedMesh>
    </>
  )
}

// Code-made shapes: shown while the model loads or if it fails.
function UnitShapes() {
  const oak = useWoodTexture('oak', [2, 1])
  const wood = <meshStandardMaterial map={oak} color="#ffffff" roughness={0.65} />
  const { width: W, height: H, depth: D, board: B, cols, rows, bottom } = U
  const cy = bottom + H / 2
  const cellH = (H - B * (rows + 1)) / rows
  const cellW = (W - B * (cols + 1)) / cols
  return (
    <>
      {/* Dark back so cubbies read as depth */}
      <mesh position={[0, cy, 0.01]}>
        <boxGeometry args={[W, H, 0.02]} />
        <meshStandardMaterial color="#3a2a1b" roughness={1} />
      </mesh>

      {/* Outer shell */}
      <mesh position={[0, bottom + B / 2, D / 2]} castShadow receiveShadow>
        <boxGeometry args={[W, B, D]} />
        {wood}
      </mesh>
      <mesh position={[0, bottom + H - B / 2, D / 2]} castShadow receiveShadow>
        <boxGeometry args={[W, B, D]} />
        {wood}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - B / 2), cy, D / 2]} castShadow receiveShadow>
          <boxGeometry args={[B, H, D]} />
          {wood}
        </mesh>
      ))}
      {/* Inner horizontal shelves */}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <mesh key={i} position={[0, bottom + B + (i + 1) * (cellH + B) - B / 2, D / 2]} castShadow receiveShadow>
          <boxGeometry args={[W - 2 * B, B, D]} />
          {wood}
        </mesh>
      ))}
      {/* Inner vertical dividers */}
      {Array.from({ length: cols - 1 }, (_, i) => (
        <mesh key={i} position={[-W / 2 + B + (i + 1) * (cellW + B) - B / 2, cy, D / 2]} castShadow receiveShadow>
          <boxGeometry args={[B, H - 2 * B, D]} />
          {wood}
        </mesh>
      ))}
      {/* Dark plinth so the unit looks floated slightly */}
      <mesh position={[0, bottom / 2, D / 2 - 0.03]}>
        <boxGeometry args={[W - 0.3, bottom, D - 0.08]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
      </mesh>

      {/* Wall hook rail + hooks */}
      <mesh position={[0, ACC_HOOKS.y + 0.12, 0.03]} castShadow>
        <boxGeometry args={[ACC_HOOKS.width + 0.5, 0.2, 0.05]} />
        {wood}
      </mesh>
      <Hooks />
    </>
  )
}

export default function AccessoriesZone({ label, products = [] }) {
  return (
    <group>
      <Furniture file={MODELS.accessoryUnit} fallback={<UnitShapes />} bucket={unitOrRail} transforms={UNIT_FIT} />
      {/* plinth under the lifted model */}
      <mesh position={[0, 0.04, U.depth / 2 - 0.03]}>
        <boxGeometry args={[U.width - 0.3, 0.078, U.depth - 0.08]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
      </mesh>

      <ZoneCarousel zone="accessories" products={products} />

      <ZoneSign label={label} icon="accessories" position={[0, 3.45, 0.5]} />
    </group>
  )
}
