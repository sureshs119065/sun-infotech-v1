import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { ROOM } from './roomConfig'
import { prefersReducedMotion } from '../lib/motion'

/* Colourful light decoration (step 14): a moving rainbow neon strip around the walls, glowing corner tubes,
   twinkling fairy-light garlands across the ceiling. Everything is emissive (no real lights); the garland
   twinkle runs in a shader uniform and the rainbow is a UV scroll of one baked texture (no canvas repaint).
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
          <mesh position={[0, 3.84, 0.075]} raycast={() => null}>
            <planeGeometry args={[W, 0.06]} />
            <meshBasicMaterial map={map} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* glowing corner tubes */}
      {[[-c, -c, 0], [c, -c, 2], [-c, c, 4], [c, c, 1]].map(([x, z, k]) => (
        <mesh key={`${x}${z}`} position={[x, 2.1, z]} raycast={() => null}>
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

// Bulb colours are written ONCE (instanceColor); the twinkle runs in the shader from one time uniform,
// so there is no per-frame setColorAt / buffer upload.
function Garlands() {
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
  const phase = useMemo(() => {
    const a = new Float32Array(count)
    for (let g = 0; g < GARLAND_Z.length; g++) for (let i = 0; i < BULBS; i++) a[g * BULBS + i] = i * 1.7 + g
    return new THREE.InstancedBufferAttribute(a, 1)
  }, [count])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uAnim: { value: 1 } }), [])
  const onBeforeCompile = useMemo(
    () => (shader) => {
      shader.uniforms.uTime = uniforms.uTime
      shader.uniforms.uAnim = uniforms.uAnim
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aPhase;\nuniform float uTime;\nuniform float uAnim;\nvarying float vK;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvK = mix(1.0, 0.6 + 0.4 * sin(uTime * 3.0 + aPhase), uAnim);')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vK;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vK;')
    },
    [uniforms]
  )

  useLayoutEffect(() => {
    const m = mesh.current
    const mat = new THREE.Matrix4()
    for (let g = 0; g < GARLAND_Z.length; g++) {
      for (let i = 0; i < BULBS; i++) {
        const idx = g * BULBS + i
        const p = pointOn((i + 0.5) / BULBS, GARLAND_Z[g])
        p.y -= 0.06
        mat.makeTranslation(p.x, p.y, p.z)
        m.setMatrixAt(idx, mat)
        m.setColorAt(idx, PALETTE[(i + g) % PALETTE.length])
      }
    }
    m.instanceMatrix.needsUpdate = true
    m.instanceColor.needsUpdate = true
    m.geometry.setAttribute('aPhase', phase)
  }, [phase])

  useFrame((s) => {
    const calm = prefersReducedMotion()
    uniforms.uAnim.value = calm ? 0 : 1
    uniforms.uTime.value = s.clock.elapsedTime
  })

  return (
    <group>
      {wires.map((geo, i) => (
        <mesh key={i} geometry={geo} raycast={() => null} matrixAutoUpdate={false}>
          <meshBasicMaterial color="#1b1b1b" />
        </mesh>
      ))}
      <instancedMesh ref={mesh} args={[null, null, count]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial toneMapped={false} onBeforeCompile={onBeforeCompile} />
      </instancedMesh>
    </group>
  )
}

export default function ColorLights() {
  // Coloured floor pools are baked into StoreGuide.jsx and the four coloured point lights were removed:
  // only emissive neon, tubes and instanced bulbs remain here.
  return (
    <group name="color-lights">
      <NeonStrips />
      <Garlands />
    </group>
  )
}
