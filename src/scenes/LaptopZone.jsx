import { useWoodTexture } from './textures'
import { COLORS, LAPTOP_TABLE } from './roomConfig'
import ZoneSign from './ZoneSign'
import { Furniture, MODELS } from './ShopModels'
import Logo from './Logo'
import ZoneCarousel from './ZoneCarousel'

/* Zone 1: LAPTOPS & DESKTOPS. Zone-local frame (origin on floor at the wall, +z into room).
   Floating oak table fixed to a recessed black back panel. Laptops and desktops glide along the
   table as a carousel (step 4C + 4D). */
const PANEL = { w: 6.6, h: 2.4, bottom: 0.55 }

// Code-made shapes: shown while the model loads or if it fails.
function TableShapes() {
  const oak = useWoodTexture('oak', [3, 1])
  const { width: TW, depth: TD, topY, centerZ } = LAPTOP_TABLE
  const panelCY = PANEL.bottom + PANEL.h / 2
  const t = 0.08 // trim thickness
  return (
    <>
      {/* Recessed black back panel with thin trim, so the panel reads as sunk into the wall */}
      <mesh position={[0, panelCY, 0.03]} receiveShadow>
        <boxGeometry args={[PANEL.w, PANEL.h, 0.06]} />
        <meshStandardMaterial color="#1b1714" roughness={0.55} metalness={0.15} />
      </mesh>
      {[
        [0, PANEL.bottom + PANEL.h + t / 2, PANEL.w + 2 * t, t],
        [0, PANEL.bottom - t / 2, PANEL.w + 2 * t, t],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.05]} castShadow>
          <boxGeometry args={[w, h, 0.1]} />
          <meshStandardMaterial color="#CFC8BA" roughness={0.7} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (PANEL.w / 2 + t / 2), panelCY, 0.05]} castShadow>
          <boxGeometry args={[t, PANEL.h, 0.1]} />
          <meshStandardMaterial color="#CFC8BA" roughness={0.7} />
        </mesh>
      ))}

      <mesh position={[0, PANEL.bottom + PANEL.h - 0.05, 0.07]}>
        <boxGeometry args={[PANEL.w - 0.3, 0.02, 0.02]} />
        <meshStandardMaterial color="#fff" emissive="#FFD9A0" emissiveIntensity={2.4} toneMapped={false} />
      </mesh>

      {/* Floating oak table: no legs, two wall brackets + warm underglow */}
      <mesh position={[0, topY - 0.07, centerZ]} castShadow receiveShadow>
        <boxGeometry args={[TW, 0.14, TD]} />
        <meshStandardMaterial map={oak} color="#ffffff" roughness={0.62} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (TW / 2 - 0.5), topY - 0.14 - 0.22, 0.34]} castShadow>
          <boxGeometry args={[0.06, 0.44, 0.52]} />
          <meshStandardMaterial color={COLORS.black} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, topY - 0.155, centerZ + TD / 2 - 0.08]}>
        <boxGeometry args={[TW - 0.3, 0.012, 0.03]} />
        <meshStandardMaterial color="#fff" emissive="#FFD9A0" emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
    </>
  )
}

export default function LaptopZone({ label, products = [] }) {
  return (
    <group>
      <group position={[0, 0, LAPTOP_TABLE.centerZ]}>
        <Furniture
          file={MODELS.laptopTable}
          fallback={<group position={[0, 0, -LAPTOP_TABLE.centerZ]}><TableShapes /></group>}
        />
      </group>

      <ZoneCarousel zone="laptops" products={products} />

      <Logo position={[0, 3.72, 0.03]} />
      <ZoneSign label={label} icon="laptops" position={[0, 3.1, 1.1]} />
    </group>
  )
}
