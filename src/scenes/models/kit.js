import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/* Shared geometry + material cache. 33 products x ~15 meshes would be hundreds of unique
   materials; caching by value keeps draw calls and GPU memory low. Nothing here is ever disposed
   (the set is small and reused), so models mount/unmount freely on realtime updates. */
const cache = new Map()
const memo = (key, make) => {
  let v = cache.get(key)
  if (!v) {
    v = make()
    cache.set(key, v)
  }
  return v
}

export const box = (w, h, d) => memo(`b|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d))
export const rbox = (w, h, d, r = 0.004, seg = 3) =>
  memo(`rb|${w}|${h}|${d}|${r}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) - 1e-4))
export const cyl = (rt, rb, h, seg = 24, open = false) =>
  memo(`c|${rt}|${rb}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open))
export const plane = (w, h) => memo(`p|${w}|${h}`, () => new THREE.PlaneGeometry(w, h))
export const circle = (r, seg = 24) => memo(`ci|${r}|${seg}`, () => new THREE.CircleGeometry(r, seg))
export const torus = (R, r, arc = Math.PI * 2, rs = 10, ts = 40) =>
  memo(`t|${R}|${r}|${arc}|${rs}|${ts}`, () => new THREE.TorusGeometry(R, r, rs, ts, arc))

function roundedRectShape(w, h, r) {
  const x = -w / 2
  const y = -h / 2
  const s = new THREE.Shape()
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  s.closePath()
  return s
}

// Slab with a real xy corner radius (RoundedBoxGeometry only allows radius <= half the thickness,
// too tight for phones). Centred on the origin, front face toward +z.
export const slab = (w, h, d, r, bevel = Math.min(d * 0.18, 0.0015)) =>
  memo(`s|${w}|${h}|${d}|${r}|${bevel}`, () => {
    const inner = Math.max(r - bevel, 0.0005)
    const geo = new THREE.ExtrudeGeometry(roundedRectShape(w - 2 * bevel, h - 2 * bevel, inner), {
      depth: d - 2 * bevel,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 8,
    })
    geo.translate(0, 0, -(d - 2 * bevel) / 2)
    return geo
  })

// Flat rounded-rectangle face with 0..1 UVs (ShapeGeometry's default UVs are in metres, not 0..1).
export const rrPlane = (w, h, r) =>
  memo(`rr|${w}|${h}|${r}`, () => {
    const geo = new THREE.ShapeGeometry(roundedRectShape(w, h, r), 8)
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5)
    return geo
  })

// ---- materials ----
export const mat = (color, roughness = 0.5, metalness = 0, extra = {}) =>
  memo(`m|${color}|${roughness}|${metalness}|${JSON.stringify(extra)}`, () =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
  )

// Glowing display: emissive picture + a thin clearcoat layer for the glass sheen. Black base colour + emissive map
// keeps the picture bright under any light. Clearcoat is switched off on the lowest quality tier (setScreenQuality).
const screens = new Set()
let screenCoat = 0.7
export const screenMat = (map, intensity = 1.7) =>
  memo(`sc|${map.uuid}|${intensity}`, () => {
    const m = new THREE.MeshPhysicalMaterial({
      color: '#000000',
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: intensity,
      roughness: 0.18,
      metalness: 0,
      clearcoat: screenCoat,
      clearcoatRoughness: 0.06,
      toneMapped: false,
    })
    m.userData.bloom = true // picked up by ShowroomFx
    screens.add(m)
    return m
  })
export function setScreenQuality(q) {
  const v = q >= 1 ? 0.7 : 0
  if (v === screenCoat) return
  screenCoat = v
  screens.forEach((m) => {
    m.clearcoat = v
    m.needsUpdate = true
  })
}

export const glow = (color, intensity = 2) =>
  memo(`g|${color}|${intensity}`, () =>
    new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: intensity, toneMapped: false })
  )

export const mapMat = (map, roughness = 0.6, metalness = 0) =>
  memo(`mm|${map.uuid}|${roughness}|${metalness}`, () =>
    new THREE.MeshStandardMaterial({ map, roughness, metalness })
  )

export const hash = (str = '') => {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}
