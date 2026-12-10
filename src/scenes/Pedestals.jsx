import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { MODEL_DIMENSIONS, modelKind } from './models/dimensions'
import { ZONE_ACCENT } from './roomConfig'

/* Lit pedestals for a whole carousel in TWO draw calls: one instanced dark puck + one instanced additive rim-glow
   plane. Each instance follows its CarouselItem group (the registry), so pedestals glide with the products.
   Glow strength is eased per item (idle / hover / focus) by CarouselItem (entry.hl) and applied as instance colour. */

const PUCK_H = 0.012
const puckGeo = new THREE.CylinderGeometry(1, 1.05, PUCK_H, 36)
const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const puckMat = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.32, metalness: 0.55 })

function makeRingTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,0.10)')
  r.addColorStop(0.3, 'rgba(255,255,255,0.05)')
  r.addColorStop(0.37, 'rgba(255,255,255,0.2)')
  r.addColorStop(0.405, 'rgba(255,255,255,1)')
  r.addColorStop(0.46, 'rgba(255,255,255,0.22)')
  r.addColorStop(0.62, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const tmpM = new THREE.Matrix4()
const tmpQ = new THREE.Quaternion()
const tmpP = new THREE.Vector3()
const tmpS = new THREE.Vector3()
const tmpC = new THREE.Color()
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0)

export default function Pedestals({ zone, products, registry }) {
  const puck = useRef()
  const glow = useRef()
  const n = products.length
  const accent = useMemo(() => new THREE.Color(ZONE_ACCENT[zone] || '#16A34A'), [zone])
  const ringTex = useMemo(makeRingTexture, [])
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [ringTex]
  )
  useEffect(() => () => { ringTex.dispose(); glowMat.dispose() }, [ringTex, glowMat])

  useEffect(() => {
    // allocate instanceColor once
    if (!glow.current) return
    for (let i = 0; i < n; i++) glow.current.setColorAt(i, tmpC.setScalar(0))
  }, [n])

  useFrame(() => {
    const p = puck.current
    const gl = glow.current
    if (!p || !gl || !gl.instanceColor) return
    for (let i = 0; i < n; i++) {
      const prod = products[i]
      const e = registry.current.get(prod.id)
      const kind = modelKind(prod)
      const g = e?.g
      if (!g || !g.visible || kind === 'headphones' || g.scale.x < 0.05) {
        p.setMatrixAt(i, HIDE)
        gl.setMatrixAt(i, HIDE)
        continue
      }
      const d = MODEL_DIMENSIONS[kind]
      const R = Math.max(d.w, d.d * 1.8) * 0.5 * 1.18 * g.scale.x
      tmpP.set(g.position.x, g.position.y - PUCK_H / 2 + 0.0005, g.position.z)
      p.setMatrixAt(i, tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(R, 1, R)))
      tmpP.y = g.position.y + 0.0015
      gl.setMatrixAt(i, tmpM.compose(tmpP, tmpQ.identity(), tmpS.set(R * 2.7, 1, R * 2.7)))
      gl.setColorAt(i, tmpC.copy(accent).multiplyScalar(e.hl * 1.6))
    }
    p.instanceMatrix.needsUpdate = true
    gl.instanceMatrix.needsUpdate = true
    gl.instanceColor.needsUpdate = true
  })

  if (!n) return null
  return (
    <group name={`pedestals-${zone}`}>
      <instancedMesh key={`p${n}`} ref={puck} args={[puckGeo, puckMat, n]} frustumCulled={false} />
      <instancedMesh key={`g${n}`} ref={glow} args={[glowGeo, glowMat, n]} frustumCulled={false} renderOrder={2} />
    </group>
  )
}
