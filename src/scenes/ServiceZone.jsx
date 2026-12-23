import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { COLORS, SERVICE_DESK as D } from './roomConfig'
import ZoneSign from './ZoneSign'
import { Furniture, MODELS } from './ShopModels'
import { useCameraStore } from '../store/cameraStore'
import { useServiceStore } from '../store/serviceStore'

/* Zone 4: SERVICE DESK. White counter, monitor listing active service names, tool pegboard,
   wall sign. Zone-local frame. */

const FONT = '"Inter", system-ui, sans-serif'

function useCanvasTexture(draw, w, h, deps) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function useMonitorTexture(names) {
  return useCanvasTexture(
    (g, w, h) => {
      g.fillStyle = '#111'
      g.fillRect(0, 0, w, h)
      g.fillStyle = COLORS.green
      g.fillRect(0, 0, w, 54)
      g.fillStyle = '#fff'
      g.font = `700 28px ${FONT}`
      g.textBaseline = 'middle'
      g.fillText('OUR SERVICES', 24, 28)
      const shown = names.slice(0, 6)
      g.font = `600 30px ${FONT}`
      shown.forEach((n, i) => {
        const y = 100 + i * 46
        g.fillStyle = COLORS.green
        g.beginPath()
        g.arc(34, y, 7, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#F5F3EF'
        g.fillText(n.length > 24 ? n.slice(0, 23) + '…' : n, 56, y)
      })
      if (names.length > 6) {
        g.fillStyle = '#9a958b'
        g.font = `500 24px ${FONT}`
        g.fillText(`+ ${names.length - 6} more`, 56, 100 + 6 * 46)
      }
      if (!names.length) {
        g.fillStyle = '#9a958b'
        g.font = `500 28px ${FONT}`
        g.fillText('Ask at the desk', 24, 110)
      }
    },
    512,
    400,
    [names.join('|')]
  )
}

function usePegboardTexture() {
  return useCanvasTexture(
    (g, w, h) => {
      g.fillStyle = COLORS.beige
      g.fillRect(0, 0, w, h)
      g.fillStyle = 'rgba(60,50,38,0.38)'
      for (let x = 12; x < w; x += 24) for (let y = 12; y < h; y += 24) {
        g.beginPath()
        g.arc(x, y, 2.6, 0, Math.PI * 2)
        g.fill()
      }
      g.strokeStyle = COLORS.black
      g.fillStyle = COLORS.black
      g.lineWidth = 7
      g.lineCap = 'round'
      g.lineJoin = 'round'
      const cell = (i) => [(i % 3) * (w / 3) + w / 6, (i < 3 ? 0 : 1) * (h / 2) + h / 4]
      // 0 screwdriver
      let [x, y] = cell(0)
      g.strokeRect(x - 10, y - 52, 20, 52)
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 52); g.stroke()
      // 1 wrench
      ;[x, y] = cell(1)
      g.beginPath(); g.moveTo(x, y + 56); g.lineTo(x, y - 24); g.stroke()
      g.beginPath(); g.arc(x, y - 40, 20, 0.9 * Math.PI, 2.1 * Math.PI, true); g.stroke()
      // 2 pliers
      ;[x, y] = cell(2)
      g.beginPath(); g.moveTo(x - 24, y + 56); g.lineTo(x + 8, y - 16); g.lineTo(x + 8, y - 52); g.stroke()
      g.beginPath(); g.moveTo(x + 24, y + 56); g.lineTo(x - 8, y - 16); g.lineTo(x - 8, y - 52); g.stroke()
      // 3 phone
      ;[x, y] = cell(3)
      g.beginPath(); g.roundRect(x - 22, y - 40, 44, 80, 8); g.stroke()
      g.beginPath(); g.moveTo(x - 7, y + 28); g.lineTo(x + 7, y + 28); g.stroke()
      // 4 laptop
      ;[x, y] = cell(4)
      g.strokeRect(x - 40, y - 34, 80, 52)
      g.beginPath(); g.moveTo(x - 54, y + 36); g.lineTo(x + 54, y + 36); g.stroke()
      // 5 chip
      ;[x, y] = cell(5)
      g.strokeRect(x - 26, y - 26, 52, 52)
      for (let k = -1; k <= 1; k++) {
        g.beginPath(); g.moveTo(x + k * 16, y - 26); g.lineTo(x + k * 16, y - 42); g.stroke()
        g.beginPath(); g.moveTo(x + k * 16, y + 26); g.lineTo(x + k * 16, y + 42); g.stroke()
        g.beginPath(); g.moveTo(x - 26, y + k * 16); g.lineTo(x - 42, y + k * 16); g.stroke()
        g.beginPath(); g.moveTo(x + 26, y + k * 16); g.lineTo(x + 42, y + k * 16); g.stroke()
      }
    },
    768,
    384,
    []
  )
}

// Code-made shapes: shown while the model loads or if it fails.
function DeskShapes({ screen }) {
  const mx = -1.0
  const peg = usePegboardTexture()
  const { width: W, depth: DD, topY, centerZ } = D
  return (
    <>
      {/* Counter */}
      <mesh position={[0, (topY - 0.05) / 2, centerZ]} castShadow receiveShadow>
        <boxGeometry args={[W - 0.2, topY - 0.05, DD - 0.1]} />
        <meshStandardMaterial color="#FAF8F4" roughness={0.45} />
      </mesh>
      <mesh position={[0, topY - 0.025, centerZ + 0.04]} castShadow receiveShadow>
        <boxGeometry args={[W, 0.05, DD]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.06, centerZ + 0.02]}>
        <boxGeometry args={[W - 0.3, 0.12, DD - 0.2]} />
        <meshStandardMaterial color={COLORS.black} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.5, centerZ + DD / 2 - 0.045]}>
        <boxGeometry args={[W - 0.5, 0.05, 0.012]} />
        <meshStandardMaterial color="#fff" emissive="#FFD9A0" emissiveIntensity={1.6} toneMapped={false} />
      </mesh>

      {/* Monitor facing customers */}
      <group position={[mx, topY, centerZ]}>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.03, 20]} />
          <meshStandardMaterial color="#222" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.22, -0.02]} castShadow>
          <boxGeometry args={[0.05, 0.4, 0.04]} />
          <meshStandardMaterial color="#222" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[1.28, 0.8, 0.04]} />
          <meshStandardMaterial color="#111" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.65, 0.022]}>
          <planeGeometry args={[1.2, 0.72]} />
          <meshBasicMaterial map={screen} toneMapped={false} userData={{ bloom: true }} />
        </mesh>
      </group>
      {/* Small tablet on the counter */}
      <mesh position={[1.2, topY + 0.015, centerZ + 0.05]} rotation={[-0.25, 0, 0]} castShadow>
        <boxGeometry args={[0.34, 0.02, 0.24]} />
        <meshStandardMaterial color="#222" roughness={0.4} />
      </mesh>

      {/* Pegboard with tool icons */}
      <mesh position={[0.95, 2.15, 0.02]} receiveShadow>
        <boxGeometry args={[2.6, 1.3, 0.04]} />
        <meshStandardMaterial map={peg} roughness={0.9} />
      </mesh>
    </>
  )
}

export default function ServiceZone({ label, services = [] }) {
  const names = useMemo(
    () => services.filter((s) => s.active !== false).map((s) => s.name),
    [services]
  )
  const screen = useMonitorTexture(names)
  const { centerZ } = D

  // Tapping the desk flies to it (from the store view) and opens the services panel
  const onDesk = (e) => {
    if (e.delta > 6) return // drag / orbit, not a tap
    if (useCameraStore.getState().mode === 'product') return
    e.stopPropagation()
    useCameraStore.getState().goZone('services')
    useServiceStore.getState().openPanel()
  }
  useEffect(() => () => { document.body.style.cursor = '' }, [])

  return (
    <group
      userData={{ zone: 'services' }}
      onClick={onDesk}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <group position={[0, 0, centerZ]}>
        <Furniture
          file={MODELS.serviceDesk}
          merge={false}
          clickable
          fallback={<group position={[0, 0, -centerZ]}><DeskShapes screen={screen} /></group>}
        >
          {/* Live list of service names, on the wall above the pegboard */}
          <mesh position={[0, 2.64, 0.08 - centerZ]}>
            <planeGeometry args={[0.95, 0.742]} />
            <meshBasicMaterial map={screen} toneMapped={false} userData={{ bloom: true }} />
          </mesh>
        </Furniture>
      </group>

      <ZoneSign label={label} icon="services" position={[0, 3.45, 0.06]} wall />
    </group>
  )
}
