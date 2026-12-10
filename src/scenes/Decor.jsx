import pot from './perf/pot'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { ROOM } from './roomConfig'

/* Store decor (step 13): turns the empty white walls into a tech-store interior.
   Walls: dark wainscot + warm LED trim + walnut slat panels + framed category posters + slogan banners.
   Ceiling: track spot-lights and a glowing ring. Floor: charcoal aisle runner with green edge lines.
   Corners: potted plants. Only free wall segments are decorated, so zone furniture is never covered. */

const { width: W, depth: D, height: H } = ROOM
const HW = W / 2
const HD = D / 2
const GREEN = '#16A34A'

// local frame of each wall: origin on the floor at the wall, +z into the room, x runs along the wall
const WALLS = [
  { key: 'back', pos: [0, 0, -HD], ry: 0, segs: [[-6.9, -3.7], [3.7, 6.9]] },
  { key: 'front', pos: [0, 0, HD], ry: Math.PI, segs: [[-6.9, -3.7], [3.7, 6.9]] },
  { key: 'left', pos: [-HW, 0, 0], ry: Math.PI / 2, segs: [[-6.9, -0.7], [4.6, 6.9]] },
  { key: 'right', pos: [HW, 0, 0], ry: -Math.PI / 2, segs: [[0.7, 6.9], [-6.9, -4.6]] },
]

/* ---------------- canvas helpers ---------------- */
const rr = (g, x, y, w, h, r) => {
  g.beginPath()
  if (g.roundRect) g.roundRect(x, y, w, h, r)
  else g.rect(x, y, w, h)
}
const font = (px, w = 800) => `${w} ${px}px "Barlow Condensed", Impact, "Arial Narrow", sans-serif`

function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  return lines
}

const ICONS = {
  laptop: (g) => {
    rr(g, 90, 150, 220, 140, 14); g.stroke()
    g.beginPath(); g.moveTo(60, 312); g.lineTo(340, 312); g.lineTo(322, 334); g.lineTo(78, 334); g.closePath(); g.stroke()
  },
  phone: (g) => {
    rr(g, 145, 110, 110, 230, 22); g.stroke()
    g.beginPath(); g.moveTo(182, 132); g.lineTo(218, 132); g.moveTo(182, 320); g.lineTo(218, 320); g.stroke()
  },
  headphones: (g) => {
    g.beginPath(); g.arc(200, 245, 92, Math.PI, 2 * Math.PI); g.stroke()
    rr(g, 96, 240, 42, 92, 16); g.stroke()
    rr(g, 262, 240, 42, 92, 16); g.stroke()
  },
  watch: (g) => {
    rr(g, 150, 170, 100, 120, 26); g.stroke()
    rr(g, 166, 108, 68, 60, 10); g.stroke()
    rr(g, 166, 292, 68, 60, 10); g.stroke()
    g.beginPath(); g.moveTo(200, 230); g.lineTo(200, 204); g.moveTo(200, 230); g.lineTo(224, 242); g.stroke()
  },
  wrench: (g) => {
    g.beginPath(); g.moveTo(128, 336); g.lineTo(240, 224); g.stroke()
    g.beginPath(); g.arc(272, 192, 46, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.arc(272, 192, 14, 0, Math.PI * 2); g.stroke()
  },
  chat: (g) => {
    rr(g, 100, 140, 200, 150, 30); g.stroke()
    g.beginPath(); g.moveTo(150, 290); g.lineTo(128, 336); g.lineTo(196, 290); g.stroke()
    for (const x of [156, 200, 244]) { g.beginPath(); g.arc(x, 215, 8, 0, Math.PI * 2); g.fill() }
  },
}

const POSTERS = [
  { title: 'LAPTOPS', sub: 'Power for work and play', a: '#16A34A', icon: 'laptop' },
  { title: 'SMARTPHONES', sub: 'Latest models in store', a: '#38BDF8', icon: 'phone' },
  { title: 'AUDIO & GEAR', sub: 'Gear up your day', a: '#F59E0B', icon: 'headphones' },
  { title: 'SMARTWATCHES', sub: 'Track. Connect. Go.', a: '#A78BFA', icon: 'watch' },
  { title: 'REPAIR LAB', sub: 'Screens, batteries and more', a: '#F43F5E', icon: 'wrench' },
  { title: 'ORDER ON WHATSAPP', sub: 'Pick a device, pick up in store', a: '#22C55E', icon: 'chat' },
]

const cache = new Map()
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)
}
const toTexture = (c) => {
  const t = new THREE.CanvasTexture(pot(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function posterTexture(i) {
  return cached(`poster-${i}`, () => {
    const p = POSTERS[i % POSTERS.length]
    const c = document.createElement('canvas')
    c.width = 400
    c.height = 560
    const g = c.getContext('2d')
    const bg = g.createLinearGradient(0, 0, 0, 560)
    bg.addColorStop(0, '#1c1f24')
    bg.addColorStop(1, '#0c0d0f')
    g.fillStyle = bg
    g.fillRect(0, 0, 400, 560)
    g.globalAlpha = 0.22
    g.fillStyle = p.a
    g.beginPath(); g.arc(330, 70, 170, 0, Math.PI * 2); g.fill()
    g.beginPath(); g.arc(40, 540, 140, 0, Math.PI * 2); g.fill()
    g.globalAlpha = 1
    g.fillStyle = p.a
    g.font = font(26, 700)
    g.textAlign = 'left'
    g.fillText('SUN INFOTECH', 28, 52)
    g.strokeStyle = p.a
    g.fillStyle = p.a
    g.lineWidth = 10
    g.lineJoin = 'round'
    g.lineCap = 'round'
    ICONS[p.icon](g)
    g.textAlign = 'center'
    g.fillStyle = '#fff'
    g.font = font(64)
    let y = 432
    for (const l of wrap(g, p.title, 350).slice(0, 2)) { g.fillText(l, 200, y); y += 58 }
    g.fillStyle = 'rgba(255,255,255,0.78)'
    g.font = font(27, 600)
    g.fillText(p.sub, 200, y + 6)
    g.fillStyle = p.a
    rr(g, 160, 530, 80, 8, 4); g.fill()
    return toTexture(c)
  })
}

const SLOGANS = ['FUTURE READY  •  SHOP SMART', 'LAPTOPS  •  MOBILES  •  ACCESSORIES  •  REPAIRS']
function bannerTexture(i) {
  return cached(`banner-${i}`, () => {
    const c = document.createElement('canvas')
    c.width = 1400
    c.height = 160
    const g = c.getContext('2d')
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = font(96, 800)
    g.fillStyle = '#16181b'
    g.fillText(SLOGANS[i % SLOGANS.length], 700, 86)
    return toTexture(c)
  })
}

let carpet = null
function carpetTexture() {
  if (carpet) return carpet
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.fillStyle = '#2b2e33'
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'
    g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5)
  }
  carpet = new THREE.CanvasTexture(pot(c))
  carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping
  carpet.repeat.set(2, 6)
  carpet.colorSpace = THREE.SRGBColorSpace
  return carpet
}

/* ---------------- wall pieces ---------------- */
function Slats({ a, b }) {
  const ref = useRef(null)
  const n = Math.max(1, Math.floor((b - a) / 0.13))
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    for (let i = 0; i < n; i++) {
      m.makeTranslation(a + 0.065 + i * ((b - a - 0.13) / Math.max(1, n - 1)), 0, 0)
      ref.current.setMatrixAt(i, m)
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [a, b, n])
  return (
    <instancedMesh ref={ref} args={[null, null, n]} position={[0, 2.2, 0.05]}>
      <boxGeometry args={[0.075, 2.3, 0.03]} />
      <meshStandardMaterial color="#6A4A30" roughness={0.65} />
    </instancedMesh>
  )
}

function Poster({ x, i }) {
  const map = useMemo(() => posterTexture(i), [i])
  return (
    <group position={[x, 2.15, 0.075]}>
      <mesh>
        <boxGeometry args={[1.08, 1.48, 0.03]} />
        <meshStandardMaterial color="#0d0d0d" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.017]}>
        <planeGeometry args={[1, 1.4]} />
        <meshBasicMaterial map={map} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.82, 0.05]}>
        <boxGeometry args={[0.5, 0.025, 0.05]} />
        <meshBasicMaterial color="#FFEFD0" toneMapped={false} />
      </mesh>
    </group>
  )
}

function Segment({ a, b, seed }) {
  const len = b - a
  const mid = (a + b) / 2
  const count = Math.max(1, Math.min(3, Math.floor((len - 0.4) / 1.7)))
  const step = len / count
  return (
    <group>
      {/* dark wainscot + green trim */}
      <mesh position={[mid, 0.5, 0.05]}>
        <boxGeometry args={[len, 1, 0.02]} />
        <meshStandardMaterial color="#202226" roughness={0.75} />
      </mesh>
      <mesh position={[mid, 1.012, 0.062]}>
        <boxGeometry args={[len, 0.022, 0.012]} />
        <meshBasicMaterial color={GREEN} toneMapped={false} />
      </mesh>
      <group position={[mid, 0, 0]}>
        <group position={[-mid, 0, 0]}>
          <Slats a={a} b={b} />
        </group>
      </group>
      {Array.from({ length: count }, (_, k) => (
        <Poster key={k} x={a + step * (k + 0.5)} i={seed + k} />
      ))}
      {len > 3 && (
        <mesh position={[mid, 3.62, 0.03]}>
          <planeGeometry args={[Math.min(len - 0.3, 4.2), (Math.min(len - 0.3, 4.2) * 160) / 1400]} />
          <meshBasicMaterial map={bannerTexture(seed)} transparent toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

function Walls() {
  let seed = 0
  return (
    <>
      {WALLS.map((w) => (
        <group key={w.key} position={w.pos} rotation={[0, w.ry, 0]}>
          {/* warm cove LED under the ceiling */}
          <mesh position={[0, H - 0.2, 0.06]}>
            <boxGeometry args={[W, 0.03, 0.03]} />
            <meshBasicMaterial color="#FFE9C2" toneMapped={false} />
          </mesh>
          {w.segs.map(([a, b]) => <Segment key={a} a={a} b={b} seed={seed++} />)}
        </group>
      ))}
    </>
  )
}

/* ---------------- ceiling ---------------- */
const RAIL_Z = [-4.6, 0.6, 4.6]
const SPOT_X = [-3.6, -1.8, 0, 1.8, 3.6]

function Ceiling() {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, 0, 0))
    let i = 0
    for (const z of RAIL_Z) for (const x of SPOT_X) {
      m.compose(new THREE.Vector3(x, H - 0.2, z), q, new THREE.Vector3(1, 1, 1))
      ref.current.setMatrixAt(i++, m)
    }
    ref.current.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <group>
      {RAIL_Z.map((z) => (
        <mesh key={z} position={[0, H - 0.06, z]}>
          <boxGeometry args={[9, 0.04, 0.06]} />
          <meshStandardMaterial color="#141414" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
      <instancedMesh ref={ref} args={[null, null, RAIL_Z.length * SPOT_X.length]}>
        <cylinderGeometry args={[0.055, 0.07, 0.2, 14]} />
        <meshStandardMaterial color="#101010" metalness={0.6} roughness={0.35} emissive="#FFF2DC" emissiveIntensity={0.15} />
      </instancedMesh>
      <mesh position={[0, H - 0.03, -0.25]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.4, 0.03, 8, 72]} />
        <meshBasicMaterial color="#FFF2DC" toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- floor + plants ---------------- */
function Runner() {
  const map = carpetTexture()
  const len = 9.8
  return (
    <group position={[0, 0.02, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.6, len]} />
        <meshStandardMaterial map={map} roughness={0.95} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 0.004, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.05, len]} />
          <meshBasicMaterial color={GREEN} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
        </mesh>
      ))}
    </group>
  )
}

const LEAVES = [
  [0, 0.78, 0, 0.26], [0.16, 0.62, 0.06, 0.2], [-0.15, 0.66, -0.05, 0.21], [0.04, 0.95, 0.04, 0.17], [-0.06, 0.55, 0.15, 0.18],
]
function Plant({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.15, 0.4, 16]} />
        <meshStandardMaterial color="#1E1F22" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.41, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.02, 16]} />
        <meshStandardMaterial color="#3B2A1C" roughness={1} />
      </mesh>
      {LEAVES.map(([lx, ly, lz, r], i) => (
        <mesh key={i} position={[lx, ly + 0.2, lz]} scale={[1, 1.35, 1]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i % 2 ? '#2E8B4A' : '#1F7A3D'} roughness={0.85} flatShading />
        </mesh>
      ))}
    </group>
  )
}

export default function Decor() {
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  const c = HW - 0.55
  return (
    <group name="decor">
      <Walls />
      <Ceiling />
      <Runner />
      {[[-c, -c], [c, -c], [-c, c], [c, c]].map(([x, z]) => <Plant key={`${x}${z}`} x={x} z={z} />)}
    </group>
  )
}
