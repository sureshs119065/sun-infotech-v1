import { box, slab, plane, mat, glow } from './kit'
import { resolveColor, shade } from './colorway'
import { COLORS } from '../roomConfig'

/* Power bank standing upright, front facing +z. Origin: bottom-centre.
   Height grows with `capacity` (mAh): 10000 -> 0.12, 20000 -> 0.14, 24000 -> 0.148. Width 0.068, depth 0.022. */
const W = 0.068
const D = 0.022

export default function PowerBank({ colorway, scale = 1, capacity = 20000, ...group }) {
  const body = resolveColor(colorway)
  const H = Math.min(0.16, Math.max(0.11, 0.1 + (capacity / 10000) * 0.02))
  const plastic = mat(body, 0.55, 0.05)
  const dark = mat('#0b0b0c', 0.6)

  return (
    <group scale={scale} dispose={null} {...group}>
      <group position={[0, H / 2, 0]}>
        <mesh geometry={slab(W, H, D, 0.008, 0.002)} material={plastic} castShadow />
        {/* brand stripe + 4 charge LEDs */}
        <mesh geometry={plane(0.05, 0.005)} material={mat(COLORS.green, 0.5)} position={[0, H * 0.18, D / 2 + 0.0004]} />
        {[-0.015, -0.005, 0.005, 0.015].map((x, i) => (
          <mesh key={x} geometry={box(0.006, 0.0032, 0.0008)} material={glow(i < 3 ? '#22ff7a' : '#14532d', i < 3 ? 2.2 : 0.4)} position={[x, -H / 2 + 0.022, D / 2 + 0.0004]} />
        ))}
        {/* ports on the top edge */}
        <mesh geometry={box(0.013, 0.003, 0.0055)} material={dark} position={[-0.014, H / 2 + 0.0001, 0]} />
        <mesh geometry={box(0.013, 0.003, 0.0055)} material={dark} position={[0.004, H / 2 + 0.0001, 0]} />
        <mesh geometry={box(0.007, 0.003, 0.0055)} material={mat(shade(body, -0.4), 0.6)} position={[0.022, H / 2 + 0.0001, 0]} />
      </group>
    </group>
  )
}
