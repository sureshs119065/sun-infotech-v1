import { box, mat, screenMat, plane, hash } from './kit'
import { resolveColor, shade } from './colorway'
import { wallpaper, photoScreen } from './screens'
import { MODEL_DIMENSIONS } from './dimensions'

/* Far-distance stand-in for a product (2-3 meshes instead of ~15). Same origin / orientation as the detailed models
   (bottom-centre, screen facing +z) and the same shared textures + materials, so the swap is not noticeable. */
export default function LowModel({ kind, colorway, image, seed }) {
  const d = MODEL_DIMENSIONS[kind]
  const body = resolveColor(colorway)
  const metal = mat(body, 0.4, 0.55)
  const screenKind = kind === 'allInOne' ? 'desktop' : kind
  const wp = image ? photoScreen(image, screenKind) : wallpaper(screenKind, hash(seed ?? colorway))

  if (kind === 'phone') {
    return (
      <group>
        <mesh geometry={box(d.w, d.h, d.d)} material={metal} position={[0, d.h / 2, 0]} />
        <mesh geometry={plane(d.w - 0.006, d.h - 0.006)} material={screenMat(wp, 0.9)} position={[0, d.h / 2, d.d / 2 + 0.0003]} />
      </group>
    )
  }
  if (kind === 'laptop') {
    const lidH = d.h - 0.013
    const tilt = 0.2 // lid leans back ~12 degrees
    return (
      <group>
        <mesh geometry={box(d.w, 0.013, d.d)} material={metal} position={[0, 0.0065, 0]} />
        <group position={[0, 0.013, -d.d / 2 + 0.004]} rotation={[-tilt, 0, 0]}>
          <mesh geometry={box(d.w, lidH, 0.0065)} material={metal} position={[0, lidH / 2, 0]} />
          <mesh geometry={plane(d.w - 0.03, lidH - 0.03)} material={screenMat(wp, 0.85)} position={[0, lidH / 2, 0.0036]} />
        </group>
      </group>
    )
  }
  if (kind === 'desktop' || kind === 'allInOne') {
    const mw = kind === 'allInOne' ? d.w : 0.6
    const mh = kind === 'allInOne' ? d.h - 0.1 : 0.34
    const y0 = kind === 'allInOne' ? 0.1 : d.h - mh
    return (
      <group>
        <mesh geometry={box(0.2, y0 + 0.01, 0.16)} material={metal} position={[0, (y0 + 0.01) / 2, -0.02]} />
        <mesh geometry={box(mw, mh, 0.03)} material={mat('#0b0b0c', 0.4, 0.3)} position={[0, y0 + mh / 2, 0]} />
        <mesh geometry={plane(mw - 0.03, mh - 0.03)} material={screenMat(wp, 0.85)} position={[0, y0 + mh / 2, 0.0155]} />
      </group>
    )
  }
  // headphones, smartwatch, power bank: one tinted box
  return <mesh geometry={box(d.w, d.h, d.d)} material={mat(shade(body, -0.05), 0.45, 0.4)} position={[0, d.h / 2, 0]} />
}
