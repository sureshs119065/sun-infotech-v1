import pot from './perf/pot'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ROOM, ZONE_STANDS, ZONES, ZONE_ACCENT, ZONE_DEFAULTS } from './roomConfig'
import { prefersReducedMotion } from '../lib/motion'
import { tickScreens, resetScreens } from './models/screens'
import { setScreenQuality } from './models/kit'

/* Baked guidance + accent light (no real-time lights, 5 draw calls total):
   - ONE floor decal (single transparent plane): soft coloured pool per zone + a brand-green guide strip with chevrons
     that leads from the entrance to every zone.
   - Four additive wall washes behind the furniture (the "glowing accents on product areas").
   Also drives the slow screen scroll (high tier, off with Reduce motion) and the screen clearcoat tier. */

const { width: W, depth: D } = ROOM
export const BRAND = '#16A34A'
const px = (v, S) => ((v + W / 2) / W) * S
const pz = (v, S) => ((v + D / 2) / D) * S

function useGuideTexture(size) {
  const tex = useMemo(() => {
    const S = size
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    // pools of zone colour on the floor
    const pools = [
      ['laptops', 0, -5.1, 3.9, 1.9],
      ['mobiles', -5.6, -2.2, 1.9, 3.3],
      ['accessories', 5.6, -2.2, 1.9, 3.3],
      ['services', 0, 5.4, 3.5, 1.8],
    ]
    pools.forEach(([z, x, y, rx, rz]) => {
      g.save()
      g.translate(px(x, S), pz(y, S))
      g.scale(rx / W * S, rz / D * S)
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
      r.addColorStop(0, hexA(ZONE_ACCENT[z], 0.34))
      r.addColorStop(0.55, hexA(ZONE_ACCENT[z], 0.14))
      r.addColorStop(1, hexA(ZONE_ACCENT[z], 0))
      g.fillStyle = r
      g.beginPath()
      g.arc(0, 0, 1, 0, Math.PI * 2)
      g.fill()
      g.restore()
    })
    // brand guide strip: from the services stand through the entrance to the hub, then out to the three other zones
    const hubZ = -2.2
    const paths = [
      [[ZONE_STANDS.services.x, ZONE_STANDS.services.z - 0.9], [0, hubZ]],
      [[0, hubZ], [ZONE_STANDS.laptops.x, ZONE_STANDS.laptops.z + 0.9]],
      [[0, hubZ], [ZONE_STANDS.mobiles.x + 0.9, hubZ]],
      [[0, hubZ], [ZONE_STANDS.accessories.x - 0.9, hubZ]],
    ]
    const lw = (0.17 / W) * S
    g.lineCap = 'round'
    g.shadowColor = BRAND
    g.shadowBlur = lw * 1.6
    g.strokeStyle = hexA(BRAND, 0.9)
    g.lineWidth = lw
    paths.forEach(([a, b]) => {
      g.beginPath()
      g.moveTo(px(a[0], S), pz(a[1], S))
      g.lineTo(px(b[0], S), pz(b[1], S))
      g.stroke()
    })
    g.shadowBlur = 0
    // chevrons pointing away from the hub / entrance
    g.strokeStyle = 'rgba(255,255,255,0.92)'
    g.lineWidth = lw * 0.2
    g.lineJoin = 'miter'
    g.lineCap = 'butt'
    const chev = (x, y, ang) => {
      const s = lw * 0.55
      g.save()
      g.translate(x, y)
      g.rotate(ang)
      g.beginPath()
      g.moveTo(-s * 0.7, -s)
      g.lineTo(s * 0.4, 0)
      g.lineTo(-s * 0.7, s)
      g.stroke()
      g.restore()
    }
    paths.forEach(([a, b], idx) => {
      const [x0, y0, x1, y1] = [px(a[0], S), pz(a[1], S), px(b[0], S), pz(b[1], S)]
      const len = Math.hypot(x1 - x0, y1 - y0)
      const n = Math.max(2, Math.floor(len / (lw * 3.4)))
      let ang = Math.atan2(y1 - y0, x1 - x0)
      if (idx === 0) ang += Math.PI // services leg points toward the services stand (away from the hub)
      for (let i = 1; i < n; i++) chev(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, ang)
    })
    const t = new THREE.CanvasTexture(pot(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [size])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

// Floor decals: ONE canvas atlas (4 plates) + ONE merged geometry = 1 draw call. Each plate faces the customer
// walking out from the hub (text top points toward the zone).
const DECAL_ZONES = ['laptops', 'mobiles', 'accessories', 'services']
const DECAL_AT = { laptops: [0, -3.4], mobiles: [-3.4, -2.2], accessories: [3.4, -2.2], services: [0, 3.0] }
const ICONS = {
  laptops: ['M4 6h16v10H4z', 'M2 19h20'],
  mobiles: ['M8 2.5h8a1.5 1.5 0 011.5 1.5v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5z', 'M11 18.5h2'],
  accessories: ['M4 14v-2a8 8 0 0116 0v2', 'M3 13h4v7H3z', 'M17 13h4v7h-4z'],
  services: ['M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2-.5-.5-2z'],
}
function useDecals(labels, visible) {
  const key = JSON.stringify([labels, visible])
  const { map, geo } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const g = c.getContext('2d')
    const geos = []
    DECAL_ZONES.forEach((z, i) => {
      if (visible[z] === false) return
      const col = i % 2
      const row = Math.floor(i / 2)
      const x0 = col * 512
      const y0 = row * 256
      g.save()
      g.translate(x0, y0)
      const acc = ZONE_ACCENT[z]
      g.fillStyle = 'rgba(17,17,17,0.9)'
      g.strokeStyle = acc
      g.lineWidth = 8
      g.beginPath()
      g.roundRect ? g.roundRect(8, 8, 496, 240, 40) : g.rect(8, 8, 496, 240)
      g.fill()
      g.stroke()
      g.fillStyle = acc
      g.beginPath()
      g.arc(92, 128, 58, 0, Math.PI * 2)
      g.fill()
      g.save()
      g.translate(92 - 36, 128 - 36)
      g.scale(3, 3)
      g.strokeStyle = '#111'
      g.lineWidth = 1.8
      g.lineCap = g.lineJoin = 'round'
      ICONS[z].forEach((d) => g.stroke(new Path2D(d)))
      g.restore()
      const text = String(labels[z] || '').toUpperCase()
      let fs = 56
      g.font = `800 ${fs}px Inter, system-ui, sans-serif`
      while (g.measureText(text).width > 320 && fs > 26) {
        fs -= 2
        g.font = `800 ${fs}px Inter, system-ui, sans-serif`
      }
      g.fillStyle = '#fff'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(text, 330, 132)
      g.restore()
      // quad (1.6 x 0.8 m) lying flat, text top toward the zone, uv mapped into this atlas cell
      const q = new THREE.PlaneGeometry(1.6, 0.8).rotateX(-Math.PI / 2)
      const uv = q.attributes.uv
      for (let k = 0; k < uv.count; k++) uv.setXY(k, col * 0.5 + uv.getX(k) * 0.5, 1 - (row + 1) * 0.5 + uv.getY(k) * 0.5)
      q.rotateY(ZONES[z].rotationY)
      q.translate(DECAL_AT[z][0], 0.026, DECAL_AT[z][1])
      geos.push(q)
    })
    const t = new THREE.CanvasTexture(pot(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return { map: t, geo: geos.length ? mergeGeometries(geos) : null }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { map.dispose(); geo?.dispose() }, [map, geo])
  return { map, geo }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`
}

function useWashTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const g = c.getContext('2d')
    g.translate(32, 150)
    g.scale(1, 2.1)
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 62)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.5, 'rgba(255,255,255,0.35)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(-32, -150, 64, 300)
    return new THREE.CanvasTexture(pot(c))
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

// world placement of the four wall washes
const WASHES = [
  { pos: [0, 1.9, -6.94], ry: 0, w: 6.6, h: 3.6 }, // laptops
  { pos: [-6.94, 1.9, -2.2], ry: Math.PI / 2, w: 5.2, h: 3.6 }, // mobiles
  { pos: [6.94, 1.9, -2.2], ry: -Math.PI / 2, w: 5.2, h: 3.6 }, // accessories
  { pos: [0, 1.7, 6.94], ry: Math.PI, w: 5.6, h: 3.4 }, // services
]

export default function StoreGuide({ mobile = false, quality = 2, settings }) {
  const guide = useGuideTexture(mobile ? 512 : 1024)
  const wash = useWashTexture()
  const labels = { ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }
  const visible = { ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }
  const decals = useDecals(labels, visible)
  const guideMat = useRef()
  const high = !mobile && quality >= 2

  useEffect(() => {
    setScreenQuality(quality)
  }, [quality])
  useEffect(() => {
    if (!high) resetScreens()
  }, [high])

  const frame = useRef(0)
  useFrame((s) => {
    if (!high || prefersReducedMotion()) return
    if (++frame.current % 2 === 0) tickScreens(s.clock.elapsedTime)
    if (guideMat.current) guideMat.current.opacity = 0.92 + 0.08 * Math.sin(s.clock.elapsedTime * 2)
  })

  return (
    <group name="store-guide">
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2} renderOrder={0}>
        <planeGeometry args={[W, D]} />
        <meshBasicMaterial
          ref={guideMat}
          map={guide}
          transparent
          depthWrite={false}
          toneMapped={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      {decals.geo && (
        <mesh geometry={decals.geo} renderOrder={1}>
          <meshBasicMaterial map={decals.map} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
        </mesh>
      )}
      {WASHES.map((w, i) => (
        <mesh key={i} position={w.pos} rotation-y={w.ry}>
          <planeGeometry args={[w.w, w.h]} />
          <meshBasicMaterial
            map={wash}
            color="#FFD7A0"
            transparent
            opacity={0.5}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}
