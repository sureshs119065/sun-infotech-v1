import { box, rbox, cyl, plane, torus, mat, screenMat, mapMat, glow, hash } from './kit'
import { resolveColor, shade, hasRGB } from './colorway'
import { wallpaper, photoScreen, keyboardTexture } from './screens'

/* Desktop: monitor + tower + keyboard + mouse. With allInOne (iMac / All-in-One) only the
   monitor with a chin and a stand. Origin: centre of the set on the surface, facing +z.
   Nominal size ~0.85 x 0.5 (w x d), height ~0.53. */
function Monitor({ body, wp, allInOne, ...p }) {
  const w = allInOne ? 0.6 : 0.58
  const h = allInOne ? 0.38 : 0.34
  const chin = allInOne ? 0.06 : 0
  const y0 = allInOne ? 0.1 : 0.19
  return (
    <group {...p}>
      {/* foot + neck */}
      <mesh geometry={rbox(allInOne ? 0.22 : 0.2, 0.012, 0.15, 0.005)} material={mat(shade(body, allInOne ? 0 : -0.1), 0.4, 0.6)} position={[0, 0.006, 0.02]} castShadow />
      <mesh geometry={box(0.04, y0, 0.02)} material={mat(shade(body, allInOne ? 0 : -0.1), 0.4, 0.6)} position={[0, y0 / 2, -0.02]} castShadow />
      {/* panel */}
      <mesh geometry={rbox(w, h + chin, 0.02, 0.008)} material={mat(allInOne ? body : '#0b0b0c', 0.4, allInOne ? 0.55 : 0.2)} position={[0, y0 + (h + chin) / 2, 0]} castShadow />
      <mesh geometry={plane(w - 0.03, h - 0.03)} material={screenMat(wp, 0.9)} position={[0, y0 + chin + h / 2, 0.0105]} />
    </group>
  )
}

function Tower({ body, colorway, ...p }) {
  const rgb = hasRGB(colorway)
  const front = rgb ? '#0c0c0d' : body
  return (
    <group {...p}>
      <mesh geometry={rbox(0.2, 0.45, 0.42, 0.012)} material={mat(front, 0.45, 0.35)} position={[0, 0.225, 0]} castShadow />
      {rgb ? (
        // three RGB fans on the front panel
        [0.1, 0.225, 0.35].map((y) => (
          <group key={y} position={[0, y, 0.212]}>
            <mesh geometry={torus(0.045, 0.006, Math.PI * 2, 8, 32)} material={glow('#22ff7a', 2.4)} />
            <mesh geometry={torus(0.02, 0.004, Math.PI * 2, 8, 24)} material={glow('#22ff7a', 1.4)} />
          </group>
        ))
      ) : (
        <>
          <mesh geometry={plane(0.14, 0.012)} material={mat(shade(body, -0.25), 0.8)} position={[0, 0.33, 0.2115]} />
          <mesh geometry={plane(0.14, 0.012)} material={mat(shade(body, -0.25), 0.8)} position={[0, 0.3, 0.2115]} />
        </>
      )}
      {/* power button + LED */}
      <mesh geometry={cyl(0.009, 0.009, 0.006, 16)} material={mat('#222', 0.4, 0.6)} position={[0.05, 0.415, 0.213]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={plane(0.005, 0.005)} material={glow('#22c55e', 2)} position={[0.075, 0.415, 0.2115]} />
    </group>
  )
}

export default function DesktopSet({ colorway, scale = 1, allInOne = false, image, seed, ...group }) {
  const body = resolveColor(colorway)
  const wp = image ? photoScreen(image, 'desktop') : wallpaper('desktop', hash(seed ?? colorway))
  const keys = mapMat(keyboardTexture(), 0.7)
  return (
    <group scale={scale} dispose={null} {...group}>
      {allInOne ? (
        <Monitor body={body} wp={wp} allInOne position={[0, 0, 0]} />
      ) : (
        <>
          <Monitor body={body} wp={wp} position={[-0.14, 0, 0]} />
          <Tower body={body} colorway={colorway} position={[0.3, 0, 0]} />
        </>
      )}
      {/* keyboard + mouse */}
      <group position={[allInOne ? -0.06 : -0.14, 0, 0.24]}>
        <mesh geometry={rbox(0.34, 0.012, 0.12, 0.004)} material={mat(allInOne ? shade(body, 0.1) : '#1a1a1c', 0.5, 0.3)} position={[0, 0.006, 0]} castShadow />
        <mesh geometry={plane(0.32, 0.1)} material={keys} position={[0, 0.0123, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      <mesh geometry={rbox(0.06, 0.026, 0.1, 0.012)} material={mat(allInOne ? shade(body, 0.1) : '#1a1a1c', 0.45, 0.3)} position={[allInOne ? 0.2 : 0.1, 0.013, 0.24]} castShadow />
    </group>
  )
}
