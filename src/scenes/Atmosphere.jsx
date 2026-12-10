import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROOM } from './roomConfig'
import { prefersReducedMotion } from '../lib/motion'

/* HIGH TIER ONLY (desktop, quality 2): 2 draw calls, no lights.
   - Dust: 90 tiny additive points drifting slowly in the light (one Points object). Frozen with Reduce motion.
   - Ceiling glow: one additive plane with a baked soft glow under the two ceiling light strips. */
const { width: W, depth: D, height: H } = ROOM
const COUNT = 90

function dotTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const g = c.getContext('2d')
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  r.addColorStop(0, 'rgba(255,244,225,1)')
  r.addColorStop(0.4, 'rgba(255,244,225,0.4)')
  r.addColorStop(1, 'rgba(255,244,225,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 32, 32)
  return new THREE.CanvasTexture(c)
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  // canvas top = +z; strips are at z = -3 and 2.5, about 9 x 2.4 m of soft light each
  ;[-3, 2.5].forEach((z) => {
    const cy = ((D / 2 - z) / D) * 128
    g.save()
    g.translate(64, cy)
    g.scale(1, 0.22)
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 60)
    r.addColorStop(0, 'rgba(255,255,255,0.9)')
    r.addColorStop(0.5, 'rgba(255,255,255,0.3)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(-64, -300, 128, 600)
    g.restore()
  })
  return new THREE.CanvasTexture(c)
}

export default function Atmosphere() {
  const pts = useRef()
  const frame = useRef(0)
  const dot = useMemo(dotTexture, [])
  const glow = useMemo(glowTexture, [])
  const data = useMemo(() => {
    const pos = new Float32Array(COUNT * 3)
    const seed = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * (W - 2)
      pos[i * 3 + 1] = 0.4 + Math.random() * 3.4
      pos[i * 3 + 2] = (Math.random() - 0.5) * (D - 2)
      seed[i * 3] = Math.random() * 6.28
      seed[i * 3 + 1] = 0.01 + Math.random() * 0.02 // fall speed
      seed[i * 3 + 2] = Math.random() * 6.28
    }
    return { pos, seed, base: pos.slice() }
  }, [])
  useEffect(() => () => { dot.dispose(); glow.dispose() }, [dot, glow])

  useFrame((s, delta) => {
    if (prefersReducedMotion() || !pts.current) return
    if (++frame.current % 2) return
    const t = s.clock.elapsedTime
    const { pos, seed, base } = data
    const dt = Math.min(delta, 0.05) * 2
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3
      base[k + 1] -= seed[k + 1] * dt * 6
      if (base[k + 1] < 0.3) base[k + 1] = 3.9
      pos[k] = base[k] + Math.sin(t * 0.25 + seed[k]) * 0.35
      pos[k + 1] = base[k + 1]
      pos[k + 2] = base[k + 2] + Math.cos(t * 0.2 + seed[k + 2]) * 0.35
    }
    pts.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <group name="atmosphere">
      <points ref={pts} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={data.pos} count={COUNT} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial map={dot} size={0.06} sizeAttenuation transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <mesh position={[0, H - 0.02, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshBasicMaterial map={glow} color="#FFE3BD" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
