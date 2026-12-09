import { cyl, slab, rrPlane, box, mat, screenMat, glow, hash } from './kit'
import { resolveColor, shade } from './colorway'
import { wallpaper, photoScreen } from './screens'

/* Smartwatch standing on its strap loop, face toward +z. Origin: bottom-centre.
   Nominal size 0.05 (w) x 0.08 (d) x 0.08 (h). */
const Y = 0.04 // body centre height, equals strap loop radius so the loop touches the surface
const LOOP = 0.04

export default function Smartwatch({ colorway, scale = 1, image, seed, ...group }) {
  const band = resolveColor(colorway)
  const wp = image ? photoScreen(image, 'watch') : wallpaper('watch', hash(seed ?? colorway))
  const strapMat = mat(band, 0.7, 0, { side: 2 }) // DoubleSide for the open ring
  const casing = mat(shade(band, 0.18), 0.3, 0.8)

  return (
    <group scale={scale} dispose={null} {...group}>
      {/* strap: an open ring lying behind the case so it leaves the case top and bottom */}
      <mesh geometry={cyl(LOOP, LOOP, 0.022, 36, true)} material={strapMat} rotation={[0, 0, Math.PI / 2]} position={[0, Y, -LOOP + 0.006]} castShadow />
      {/* case, screen, crown, side button */}
      <mesh geometry={slab(0.044, 0.052, 0.0115, 0.013)} material={casing} position={[0, Y, 0]} castShadow />
      <mesh geometry={rrPlane(0.038, 0.046, 0.01)} material={screenMat(wp, 0.9)} position={[0, Y, 0.0059]} />
      <mesh geometry={cyl(0.0035, 0.0035, 0.006, 14)} material={mat('#2a2a2d', 0.3, 0.8)} position={[0.0245, Y + 0.008, 0]} rotation={[0, 0, Math.PI / 2]} />
      <mesh geometry={box(0.003, 0.014, 0.003)} material={casing} position={[0.0228, Y - 0.01, 0]} />
      <mesh geometry={cyl(0.0018, 0.0018, 0.002, 10)} material={glow('#ff3b30', 1.2)} position={[0.0255, Y + 0.008, 0]} rotation={[0, 0, Math.PI / 2]} />
    </group>
  )
}
