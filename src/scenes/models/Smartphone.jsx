import { box, cyl, rrPlane, slab, mat, screenMat, glow, hash } from './kit'
import { resolveColor, shade, isTitanium } from './colorway'
import { wallpaper, photoScreen } from './screens'

/* Smartphone standing upright, screen facing +z. Origin: bottom-centre.
   Nominal size 0.072 x 0.152 x 0.0085. The shelf placement may lean it back slightly. */
const W = 0.072
const H = 0.152
const T = 0.0085

export default function Smartphone({ colorway, scale = 1, image, seed, ...group }) {
  const body = resolveColor(colorway)
  const ti = isTitanium(colorway)
  const frame = mat(ti ? body : shade(body, -0.12), ti ? 0.35 : 0.3, ti ? 0.8 : 0.5)
  const back = mat(body, ti ? 0.45 : 0.22, ti ? 0.3 : 0.05)
  const wp = image ? photoScreen(image, 'phone') : wallpaper('phone', hash(seed ?? colorway))
  const glass = mat('#050505', 0.08, 0.6)
  const ring = mat('#2b2b2e', 0.3, 0.9)
  const lenses = [[-0.0085, 0.0085], [-0.0085, -0.0085], [0.0085, 0]] // [x, y] offsets inside the camera plate

  return (
    <group scale={scale} dispose={null} {...group}>
      <group position={[0, H / 2, 0]}>
        {/* body */}
        <mesh geometry={slab(W, H, T, 0.011)} material={frame} castShadow />
        {/* back glass (slightly inset so the frame colour shows at the edge) */}
        <mesh geometry={rrPlane(W - 0.003, H - 0.003, 0.0095)} material={back} position={[0, 0, -T / 2 - 0.0002]} rotation={[0, Math.PI, 0]} />
        {/* screen + dynamic island */}
        <mesh geometry={rrPlane(W - 0.0055, H - 0.0055, 0.0095)} material={screenMat(wp, 0.9)} position={[0, 0, T / 2 + 0.0002]} />
        <mesh geometry={rrPlane(0.02, 0.006, 0.003)} material={mat('#000', 0.2)} position={[0, H / 2 - 0.0125, T / 2 + 0.0004]} />
        {/* side buttons */}
        <mesh geometry={box(0.0012, 0.018, 0.003)} material={frame} position={[W / 2 + 0.0004, 0.025, 0]} />
        <mesh geometry={box(0.0012, 0.012, 0.003)} material={frame} position={[-W / 2 - 0.0004, 0.03, 0]} />
        <mesh geometry={box(0.0012, 0.012, 0.003)} material={frame} position={[-W / 2 - 0.0004, 0.012, 0]} />

        {/* camera island on the back, top-left as seen from behind */}
        <group position={[0.0185, H / 2 - 0.022, -T / 2 - 0.0012]}>
          <mesh geometry={slab(0.032, 0.032, 0.0018, 0.008, 0.0005)} material={mat(shade(body, -0.08), 0.25, 0.2)} />
          {lenses.map(([x, y], i) => (
            <group key={i} position={[x, y, -0.0012]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh geometry={cyl(0.0068, 0.0068, 0.0016, 20)} material={ring} />
              <mesh geometry={cyl(0.0052, 0.0052, 0.0019, 20)} material={glass} />
            </group>
          ))}
          <mesh geometry={cyl(0.0022, 0.0022, 0.0016, 12)} material={glow('#fff3d0', 0.8)} position={[0.0085, 0.0095, -0.0012]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      </group>
    </group>
  )
}
