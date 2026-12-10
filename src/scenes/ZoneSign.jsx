import StaticMerge from './perf/StaticMerge'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { Center, RoundedBox, Text3D } from '@react-three/drei'
import font from 'three/examples/fonts/helvetiker_bold.typeface.json'
import ErrorBoundary from '../components/ErrorBoundary'
import { ROOM, COLORS, ZONE_ACCENT } from './roomConfig'

// Pictograms (24x24 paths) drawn on a crisp 256px canvas
const ICON_PATHS = {
  laptops: ['M4 6h16v10H4z', 'M2 19h20'],
  mobiles: ['M8 2.5h8a1.5 1.5 0 011.5 1.5v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5z', 'M11 18.5h2'],
  accessories: ['M4 14v-2a8 8 0 0116 0v2', 'M3 13h4v7H3z', 'M17 13h4v7h-4z'],
  services: ['M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2-.5-.5-2z'],
}

function useHaloTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 64
    const g = c.getContext('2d')
    g.translate(64, 32)
    g.scale(1, 0.5)
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 64)
    r.addColorStop(0, 'rgba(255,255,255,0.9)')
    r.addColorStop(0.6, 'rgba(255,255,255,0.25)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(-64, -64, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
}

function useIconTexture(icon) {
  return useMemo(() => {
    const paths = ICON_PATHS[icon]
    if (!paths || typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')
    g.scale(256 / 24, 256 / 24)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 1.7
    g.lineCap = 'round'
    g.lineJoin = 'round'
    paths.forEach((d) => g.stroke(new Path2D(d)))
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [icon])
}

// Bundled-font 3D lettering (no CDN, so the CSP cannot block it), scaled to fit the board
function FitText({ children, maxW, maxH }) {
  const g = useRef()
  return (
    <group name="dynamic" ref={g}>
      <Center onCentered={({ width, height }) => g.current?.scale.setScalar(Math.min(1.25, maxW / width, maxH / height))}>
        <Text3D font={font} size={0.36} height={0.025} curveSegments={4} bevelEnabled={false} letterSpacing={0.02}>
          {children}
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </Text3D>
      </Center>
    </group>
  )
}

/* Big section name board with a pictogram, hung from the ceiling on two rods (or flat on the wall).
   Zone-local coordinates. Bright text and green glow so each section reads at a glance, phone or desktop. */
export default function ZoneSign({ label, icon, position = [0, 3.7, 0.5], minWidth = 3, wall = false }) {
  const portrait = useThree((st) => st.size.width < st.size.height)
  // Phones: two short lines on a narrow board so the whole name fits the screen
  const words = label.split(' ')
  let lines = [label]
  if (portrait && words.length > 1 && label.length > 9) {
    let best = 1
    let diff = Infinity
    for (let k = 1; k < words.length; k++) {
      const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length)
      if (d < diff) { diff = d; best = k }
    }
    lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')]
  }
  const longest = Math.max(...lines.map((l) => l.length))
  const height = lines.length > 1 ? 0.95 : 0.8
  const iconR = portrait ? 0.25 : 0.31
  const iconW = icon ? iconR * 2 + 0.33 : 0
  const width = portrait ? Math.min(2.5, Math.max(1.9, longest * 0.27 + iconW + 0.4)) : Math.max(minWidth, label.length * 0.3 + 0.9 + iconW)
  const rod = Math.max(0.05, ROOM.height - (position[1] + height / 2))
  const tex = useIconTexture(icon)
  const halo = useHaloTexture()
  const accent = ZONE_ACCENT[icon] || COLORS.green
  const textW = width - iconW - 0.4
  const textX = iconW / 2
  return (
    <group name="dynamic" position={position}>
      <StaticMerge key={`${lines}|${width}`}>
      {/* soft accent glow behind the board (additive, one plane) */}
      <mesh position={[0, 0, -0.09]}>
        <planeGeometry args={[width + 1.1, height + 0.9]} />
        <meshBasicMaterial map={halo} color={accent} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <RoundedBox args={[width, height, 0.12]} radius={0.06} smoothness={4} castShadow>
        <meshStandardMaterial color={COLORS.black} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, -height / 2 + 0.045, 0.066]}>
        <planeGeometry args={[width - 0.2, 0.07]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {!wall && [-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 - 0.25), height / 2 + rod / 2, 0]}>
          <cylinderGeometry args={[0.014, 0.014, rod, 6]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.5} />
        </mesh>
      ))}
      {tex && (
        <group position={[-width / 2 + 0.17 + iconR, 0.02, 0.066]}>
          <mesh position={[0, 0, -0.001]}>
            <circleGeometry args={[iconR, 40]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
          <mesh>
            <planeGeometry args={[iconR * 1.5, iconR * 1.5]} />
            <meshBasicMaterial map={tex} color="#111111" transparent toneMapped={false} />
          </mesh>
        </group>
      )}
      <ErrorBoundary>
        <Suspense fallback={null}>
          <group position={[textX, 0.02, 0.07]}>
            {lines.map((l, n) => (
              <group key={l} position={[0, lines.length > 1 ? (n === 0 ? 0.2 : -0.2) : 0, 0]}>
                <FitText maxW={textW} maxH={lines.length > 1 ? 0.3 : 0.46}>{l}</FitText>
              </group>
            ))}
          </group>
        </Suspense>
      </ErrorBoundary>
      </StaticMerge>
    </group>
  )
}
