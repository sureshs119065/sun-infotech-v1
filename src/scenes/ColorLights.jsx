import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROOM } from './roomConfig'
import { prefersReducedMotion } from '../lib/motion'

/* Colourful light decoration (step 14): a moving rainbow neon strip around the walls, glowing corner tubes,
   twinkling fairy-light garlands across the ceiling, coloured floor glows in each zone and (desktop, high
   quality only) four soft coloured point lights. Everything is emissive / additive, so it is cheap.
   "Reduce motion" turns the animation off and keeps the colours. */

const { width: W, depth: D, height: H } = ROOM
const HW = W / 2
const HD = D / 2
const PALETTE = ['#FF3D81', '#FFB020', '#22D3EE', '#7C3AED', '#22C55E', '#3B82F6'].map((c) => new THREE.Color(c))

/* ---------------- rainbow neon strip ---------------- */
function useRainbow() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 4
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, 512, 0)
    const stops = ['#FF3D81', '#FFB020', '#22C55E', '#22D3EE', '#3B82F6', '#7C3AED', '#FF3D81']
    stops.forEach((s, i) => grad.addColorStop(i / (stops.length - 1), s))
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 4)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = THREE.RepeatWrapping
    t.repeat.set(2, 1)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useFrame((_, dt) => {
    if (!prefersReducedMotion()) tex.offset.x = (tex.offset.x + Math.min(dt, 0.05) * 0.06) % 1
  })
  return tex
}

const WALL_FRAMES = [
  { pos: [0, 0, -HD], ry: 0 },
  { pos: [0, 0, HD], ry: Math.PI },
  { pos: [-HW, 0, 0], ry: Math.PI / 2 },
  { pos: [HW, 0, 0], ry: -Math.PI / 2 },
]

function NeonStrips() {
  const map = useRainbow()
  const c = HW - 0.07
  return (
    <group>
      {WALL_FRAMES.map((w, i) => (
        <group key={i} position={w.pos} rotation={[0, w.ry, 0]}>
          <mesh position={[0, 3.84, 0.075]}>
            <planeGeometry args={[W, 0.06]} />
            <meshBasicMaterial map={map} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* glowing corner tubes */}
      {[[-c, -c, 0], [c, -c, 2], [-c, c, 4], [c, c, 1]].map(([x, z, k]) => (
        <mesh key={`${x}${z}`} position={[x, 2.1, z]}>
          <boxGeometry args={[0.05, 3.9, 0.05]} />
          <meshBasicMaterial color={PALETTE[k]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------- fairy-light garlands ---------------- */
const GARLAND_Z = [-5.4, -1.7, 2, 5.4]
const BULBS = 26
const SAG = 0.75
const pointOn = (t, z) => new THREE.Vector3(-6.85 + 13.7 * t, 3.93 - SAG * 4 * t * (1 - t), z)

function Garlands({ mobile }) {
  const mesh = useRef(null)
  const count = GARLAND_Z.length * BULBS
  const wires = useMemo(
    () =>
      GARLAND_Z.map((z) => {
        const pts = Array.from({ length: 28 }, (_, i) => pointOn(i / 27, z))
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 4, false)
      }),
    []
  )
  const tmp = useMemo(() => new THREE.Color(), [])
  const frame = useRef(0)

  const paint = (t) => {
    const m = mesh.current
    if (!m) return
    for (let g = 0; g < GARLAND_Z.length; g++) {
      for (let i = 0; i < BULBS; i++) {
        const idx = g * BULBS + i
        const base = PALETTE[(i + g + Math.floor(t * 1.2)) % PALETTE.length]
        const k = t === 0 ? 1 : 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7 + g)
        tmp.copy(base).multiplyScalar(k)
        m.setColorAt(idx, tmp)
      }
    }
    m.instanceColor.needsUpdate = true
  }

  useLayoutEffect(() => {
    const m = mesh.current
    const mat = new THREE.Matrix4()
    for (let g = 0; g < GARLAND_Z.length; g++) {
      for (let i = 0; i < BULBS; i++) {
        const p = pointOn((i + 0.5) / BULBS, GARLAND_Z[g])
        p.y -= 0.06
        mat.makeTranslation(p.x, p.y, p.z)
        m.setMatrixAt(g * BULBS + i, mat)
      }
    }
    m.instanceMatrix.needsUpdate = true
    paint(0)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((s) => {
    if (prefersReducedMotion()) return
    if (++frame.current % (mobile ? 6 : 3) === 0) paint(s.clock.elapsedTime)
  })

  return (
    <group>
      {wires.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshBasicMaterial color="#1b1b1b" />
        </mesh>
      ))}
      <instancedMesh ref={mesh} args={[null, null, count]} frustumCulled={false}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

/* ---------------- coloured floor glows ---------------- */
function useGlowTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'rgba(255,255,255,1)')
    r.addColorStop(0.45, 'rgba(255,255,255,0.45)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
}

const GLOWS = [
  { x: 0, z: -5.1, w: 7.4, d: 3.4, color: '#22D3EE' }, // laptops
  { x: -5.6, z: -2.2, w: 3.4, d: 6.2, color: '#FF3D81' }, // mobiles
  { x: 5.6, z: -2.2, w: 3.4, d: 6.2, color: '#FFB020' }, // accessories
  { x: 0, z: 5.5, w: 6.6, d: 3.2, color: '#22C55E' }, // services
]

function FloorGlows() {
  const map = useGlowTexture()
  const mats = useRef([])
  useFrame((s) => {
    const calm = prefersReducedMotion()
    mats.current.forEach((m, i) => {
      if (m) m.opacity = 0.5 + (calm ? 0 : 0.12 * Math.sin(s.clock.elapsedTime * 1.4 + i * 1.6))
    })
  })
  return (
    <group>
      {GLOWS.map((g, i) => (
        <mesh key={i} position={[g.x, 0.036, g.z]} rotation-x={-Math.PI / 2} renderOrder={0}>
          <planeGeometry args={[g.w, g.d]} />
          <meshBasicMaterial
            ref={(el) => (mats.current[i] = el)}
            map={map}
            color={g.color}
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

export default function ColorLights({ quality = 2, mobile = false }) {
  return (
    <group name="color-lights">
      <NeonStrips />
      <Garlands mobile={mobile} />
      <FloorGlows />
      {!mobile && quality >= 2 && (
        <>
          <pointLight color="#FF3D81" intensity={14} distance={8} decay={2} position={[-5.4, 3.2, -2.2]} />
          <pointLight color="#FFB020" intensity={14} distance={8} decay={2} position={[5.4, 3.2, -2.2]} />
          <pointLight color="#22D3EE" intensity={14} distance={8} decay={2} position={[0, 3.2, -5.6]} />
          <pointLight color="#7C3AED" intensity={14} distance={8} decay={2} position={[0, 3.2, 5.4]} />
        </>
      )}
    </group>
  )
}
