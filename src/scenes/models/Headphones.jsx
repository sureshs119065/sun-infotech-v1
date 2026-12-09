import { box, cyl, torus, mat } from './kit'
import { resolveColor, shade, isDark } from './colorway'

/* Over-ear headphones, cups on the +/-x axis, facing +z. Origin: bottom-centre of the cups.
   Nominal size 0.2 (w) x 0.1 (d) x 0.135 (h). Hang from the top of the headband for hooks. */
const R = 0.088 // headband radius
const CUP_Y = 0.047

export default function Headphones({ colorway, scale = 1, ...group }) {
  const body = resolveColor(colorway)
  const shell = mat(body, 0.4, 0.55)
  const cushion = mat(isDark(body) ? '#2a2a2c' : '#3a3a3d', 0.85, 0)
  const pad = mat(shade(body, -0.3), 0.8, 0)
  const trim = mat(shade(body, 0.12), 0.3, 0.8)

  return (
    <group scale={scale} dispose={null} {...group}>
      <group position={[0, CUP_Y, 0]}>
        {/* headband (half torus) + soft underside pad */}
        <mesh geometry={torus(R, 0.0065, Math.PI, 10, 48)} material={shell} castShadow />
        <mesh geometry={torus(R - 0.0085, 0.0045, Math.PI * 0.55, 8, 32)} material={pad} rotation={[0, 0, Math.PI * 0.225]} />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * R, 0, 0]}>
            {/* yoke, cup shell, outer plate, cushion */}
            <mesh geometry={box(0.012, 0.03, 0.012)} material={shell} position={[s * 0.004, 0.012, 0]} />
            <mesh geometry={cyl(0.047, 0.047, 0.03, 32)} material={shell} rotation={[0, 0, Math.PI / 2]} position={[s * 0.012, -0.004, 0]} castShadow />
            <mesh geometry={cyl(0.034, 0.034, 0.003, 28)} material={trim} rotation={[0, 0, Math.PI / 2]} position={[s * 0.0275, -0.004, 0]} />
            <mesh geometry={cyl(0.042, 0.04, 0.016, 28)} material={cushion} rotation={[0, 0, Math.PI / 2]} position={[s * -0.01, -0.004, 0]} />
          </group>
        ))}
      </group>
    </group>
  )
}
