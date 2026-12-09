import { rbox, plane, mat, screenMat, mapMat, glow, hash } from './kit'
import { resolveColor, shade } from './colorway'
import { wallpaper, photoScreen, keyboardTexture } from './screens'

/* Open laptop. Origin: centre of the base on the surface it stands on, screen facing +z.
   Nominal size 0.32 x 0.22 (w x d), lid height ~0.22. `angle` is the lid opening in degrees. */
const W = 0.32
const D = 0.22
const BASE_T = 0.013
const LID_T = 0.0065

export default function Laptop({ colorway, scale = 1, angle = 104, image, seed, ...group }) {
  const body = resolveColor(colorway)
  const metal = mat(body, 0.38, 0.65)
  const wp = image ? photoScreen(image, 'laptop') : wallpaper('laptop', hash(seed ?? colorway))
  const keys = mapMat(keyboardTexture(), 0.7)
  const theta = (angle * Math.PI) / 180

  return (
    <group scale={scale} dispose={null} {...group}>
      {/* base + keyboard deck + trackpad */}
      <mesh geometry={rbox(W, BASE_T, D, 0.005)} material={metal} position={[0, BASE_T / 2, 0]} castShadow />
      <mesh geometry={plane(0.27, 0.09)} material={keys} position={[0, BASE_T + 0.0002, -0.025]} rotation={[-Math.PI / 2, 0, 0]} />
      <mesh geometry={plane(0.1, 0.062)} material={mat(shade(body, 0.06), 0.3, 0.5)} position={[0, BASE_T + 0.0002, 0.067]} rotation={[-Math.PI / 2, 0, 0]} />

      {/* lid hinged at the back edge. Closed, the screen faces -y; rotating by -theta stands it up facing +z */}
      <group position={[0, BASE_T, -D / 2 + 0.004]} rotation={[-theta, 0, 0]}>
        <mesh geometry={rbox(W, LID_T, D, 0.004)} material={metal} position={[0, LID_T / 2, D / 2]} castShadow />
        <mesh geometry={plane(W - 0.008, D - 0.008)} material={mat('#060606', 0.3)} position={[0, -0.0001, D / 2]} rotation={[Math.PI / 2, 0, 0]} />
        <mesh geometry={plane(0.292, 0.1825)} material={screenMat(wp, 0.85)} position={[0, -0.0003, D / 2]} rotation={[Math.PI / 2, 0, 0]} />
        {/* tiny camera dot above the screen */}
        <mesh geometry={plane(0.004, 0.004)} material={glow('#1f3a24', 1)} position={[0, -0.0004, D - 0.0095]} rotation={[Math.PI / 2, 0, 0]} />
      </group>
    </group>
  )
}
