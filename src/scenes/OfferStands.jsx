import StaticMerge from './perf/StaticMerge'
import pot from './perf/pot'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import ErrorBoundary from '../components/ErrorBoundary'
import { useCameraStore } from '../store/cameraStore'
import { usePlayerStore, dragState } from '../store/playerStore'
import { useOfferStore } from '../store/offerStore'
import { COLLIDERS, DRAG_THRESHOLD } from './roomConfig'
import { activeOffers, kindOf } from '../lib/offers'

/* Offer stands (step 12): up to 4 tripod banner stands on both sides of the entrance aisle.
   The banner is the image the owner uploaded (cover-fitted). With no image a festival banner is
   painted on a canvas. Tap a stand to open the offers list. Stands block walking like furniture. */

const W = 0.78
const H = 1.22
const CY = 1.42 // banner centre height
const SLOTS = [
  { x: -2.3, z: 0.6, ry: 0.3 },
  { x: 2.3, z: 0.6, ry: -0.3 },
  { x: -4.3, z: 1.6, ry: 0.55 },
  { x: 4.3, z: 1.6, ry: -0.55 },
]
export const MAX_STANDS = SLOTS.length

const LEG_TOP = 0.92
const LEG_REACH = 0.44
const LEG_LEN = Math.hypot(LEG_REACH, LEG_TOP)
const LEG_TILT = Math.atan2(LEG_REACH, LEG_TOP)
const LEG_ANGLES = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3]

const METAL = <meshStandardMaterial color="#1b1b1b" metalness={0.65} roughness={0.38} />

// ctx.roundRect is missing on older Safari: fall back to a plain rectangle
const pill = (g, x, y, w, h, r) => {
  g.beginPath()
  if (g.roundRect) g.roundRect(x, y, w, h, r)
  else g.rect(x, y, w, h)
  g.fill()
}

function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (g.measureText(t).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = t
  }
  if (line) lines.push(line)
  return lines
}

// Festival banner drawn with canvas (used when the owner has not uploaded an image)
function useFallbackTexture(offer) {
  const tex = useMemo(() => {
    const k = kindOf(offer.kind)
    const c = document.createElement('canvas')
    c.width = 512
    c.height = Math.round(512 * (H / W))
    const g = c.getContext('2d')
    const grad = g.createLinearGradient(0, 0, c.width, c.height)
    grad.addColorStop(0, '#171717')
    grad.addColorStop(1, '#0b0b0b')
    g.fillStyle = grad
    g.fillRect(0, 0, c.width, c.height)
    // accent shapes
    g.fillStyle = k.a
    g.beginPath(); g.moveTo(0, c.height); g.lineTo(c.width, c.height * 0.62); g.lineTo(c.width, c.height); g.closePath(); g.fill()
    g.fillStyle = k.b
    g.beginPath(); g.moveTo(0, c.height * 0.8); g.lineTo(c.width * 0.55, c.height); g.lineTo(0, c.height); g.closePath(); g.fill()
    g.globalAlpha = 0.18
    g.fillStyle = k.glow
    g.beginPath(); g.arc(c.width * 0.85, c.height * 0.12, 120, 0, Math.PI * 2); g.fill()
    g.globalAlpha = 1

    const font = (px, w = 800) => `${w} ${px}px "Barlow Condensed", Impact, "Arial Narrow", sans-serif`
    g.textAlign = 'center'
    g.fillStyle = k.glow
    g.font = font(38, 700)
    g.fillText(k.label.toUpperCase(), c.width / 2, 78)

    // badge pill
    const badge = (offer.badge || 'SPECIAL OFFER').toUpperCase()
    g.font = font(64)
    const bw = Math.min(c.width - 60, g.measureText(badge).width + 70)
    g.fillStyle = k.glow
    pill(g, (c.width - bw) / 2, 110, bw, 96, 48)
    g.fillStyle = '#111'
    g.fillText(badge, c.width / 2, 178)

    // title
    g.fillStyle = '#fff'
    g.font = font(112)
    let y = 330
    for (const l of wrap(g, offer.title, c.width - 70).slice(0, 3)) {
      g.fillText(l.toUpperCase(), c.width / 2, y)
      y += 108
    }
    if (offer.subtitle) {
      g.fillStyle = 'rgba(255,255,255,0.88)'
      g.font = font(38, 600)
      y += 6
      for (const l of wrap(g, offer.subtitle, c.width - 90).slice(0, 2)) {
        g.fillText(l, c.width / 2, y)
        y += 46
      }
    }
    // CTA
    g.fillStyle = k.glow
    pill(g, c.width / 2 - 140, c.height - 130, 280, 74, 37)
    g.fillStyle = '#111'
    g.font = font(44)
    g.fillText('VISIT THE STORE', c.width / 2, c.height - 79)

    const t = new THREE.CanvasTexture(pot(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [offer.kind, offer.title, offer.subtitle, offer.badge])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function FallbackFace({ offer }) {
  const map = useFallbackTexture(offer)
  return <meshBasicMaterial map={map} toneMapped={false} />
}

function ImageFace({ url }) {
  const map = useTexture(url)
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    const img = map.image
    if (img?.width && img?.height) {
      // object-fit: cover
      const ia = img.width / img.height
      const ba = W / H
      map.repeat.set(1, 1)
      map.offset.set(0, 0)
      if (ia > ba) {
        map.repeat.x = ba / ia
        map.offset.x = (1 - map.repeat.x) / 2
      } else {
        map.repeat.y = ia / ba
        map.offset.y = (1 - map.repeat.y) / 2
      }
    }
    map.needsUpdate = true
  }, [map])
  return <meshBasicMaterial map={map} toneMapped={false} />
}

function Face({ offer }) {
  if (!offer.image_url) return <FallbackFace offer={offer} />
  return (
    <ErrorBoundary fallback={<FallbackFace offer={offer} />}>
      <Suspense fallback={<FallbackFace offer={offer} />}>
        <ImageFace url={offer.image_url} />
      </Suspense>
    </ErrorBoundary>
  )
}

function Stand({ offer, slot }) {
  const k = kindOf(offer.kind)
  const board = useRef(null)
  const hover = useRef(false)

  useFrame((_, delta) => {
    const s = board.current
    if (!s) return
    const target = hover.current ? 1.035 : 1
    s.scale.x += (target - s.scale.x) * Math.min(1, delta * 10)
    s.scale.y = s.scale.z = s.scale.x
  })

  const canTap = (e) => {
    if (e.delta > DRAG_THRESHOLD || dragState.active || performance.now() < dragState.until) return false
    if (useCameraStore.getState().mode !== 'store') return false
    return usePlayerStore.getState().intro === 'done'
  }

  return (
    <group position={[slot.x, 0, slot.z]} rotation={[0, slot.ry, 0]}>
      {/* floor glow */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.014, 0]} renderOrder={1}>
        <circleGeometry args={[0.66, 40]} />
        <meshBasicMaterial color={k.glow} transparent opacity={0.2} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.016, 0]} renderOrder={1}>
        <ringGeometry args={[0.62, 0.66, 48]} />
        <meshBasicMaterial color={k.a} transparent opacity={0.65} depthWrite={false} toneMapped={false} />
      </mesh>

      <StaticMerge>
      {/* tripod + pole */}
      <group position={[0, 0, -0.04]}>
        {LEG_ANGLES.map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh position={[LEG_REACH / 2, LEG_TOP / 2, 0]} rotation={[0, 0, LEG_TILT]} castShadow>
              <cylinderGeometry args={[0.013, 0.016, LEG_LEN, 8]} />
              {METAL}
            </mesh>
            <mesh position={[LEG_REACH, 0.018, 0]}>
              <sphereGeometry args={[0.024, 10, 8]} />
              <meshStandardMaterial color="#0c0c0c" roughness={0.8} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 2.1, 10]} />
          {METAL}
        </mesh>
        <mesh position={[0, LEG_TOP, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.09, 12]} />
          {METAL}
        </mesh>
        <mesh position={[0, 2.12, 0]}>
          <sphereGeometry args={[0.026, 12, 10]} />
          <meshStandardMaterial color={k.a} metalness={0.4} roughness={0.35} />
        </mesh>
      </group>
      </StaticMerge>

      {/* banner board */}
      <group ref={board} position={[0, CY, 0]}>
        <mesh castShadow>
          <boxGeometry args={[W + 0.05, H + 0.05, 0.028]} />
          <meshStandardMaterial color="#111111" roughness={0.6} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.0155]}>
          <planeGeometry args={[W, H]} />
          <Face offer={offer} />
        </mesh>
        {[H / 2 + 0.03, -H / 2 - 0.03].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <boxGeometry args={[W + 0.1, 0.04, 0.05]} />
            {METAL}
          </mesh>
        ))}
        {/* accent strip */}
        <mesh position={[0, -H / 2 - 0.058, 0.01]}>
          <boxGeometry args={[W * 0.6, 0.012, 0.012]} />
          <meshBasicMaterial color={k.glow} toneMapped={false} />
        </mesh>
      </group>

      {/* invisible tap target a little bigger than the banner */}
      <mesh
        userData={{ label: 'Offer' }}
        position={[0, CY, 0.03]}
        onClick={(e) => {
          if (!canTap(e)) return
          e.stopPropagation()
          useOfferStore.getState().openList(offer.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          hover.current = true
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          hover.current = false
          document.body.style.cursor = ''
        }}
      >
        <boxGeometry args={[W + 0.14, H + 0.2, 0.12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}

export default function OfferStands({ offers = [] }) {
  const live = useMemo(() => activeOffers(offers).slice(0, MAX_STANDS), [offers])
  const count = live.length

  // Stands are obstacles: the customer walks around them. (COLLIDERS[0..3] stay the four zones.)
  useEffect(() => {
    const boxes = SLOTS.slice(0, count).map((s) => [s.x - 0.46, s.z - 0.42, s.x + 0.46, s.z + 0.42])
    COLLIDERS.push(...boxes)
    return () => {
      for (const b of boxes) {
        const i = COLLIDERS.indexOf(b)
        if (i > 3) COLLIDERS.splice(i, 1)
      }
    }
  }, [count])

  useEffect(() => () => { document.body.style.cursor = '' }, [])

  return live.map((o, i) => <Stand key={o.id} offer={o} slot={SLOTS[i]} />)
}
