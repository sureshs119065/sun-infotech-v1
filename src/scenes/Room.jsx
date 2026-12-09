import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ContactShadows } from '@react-three/drei'
import { ROOM, SKIRTING, COLORS } from './roomConfig'

const { width: W, depth: D, height: H } = ROOM

// Procedural speckled concrete, no image download.
function useConcreteTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')
    g.fillStyle = COLORS.beige
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4000; i++) {
      const v = 175 + Math.random() * 70
      const dark = Math.random() > 0.5
      g.fillStyle = dark
        ? `rgba(${v - 40},${v - 46},${v - 58},0.16)`
        : `rgba(255,252,245,0.14)`
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(5, 5)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function Walls() {
  const mat = (
    <meshStandardMaterial color={COLORS.offwhite} roughness={0.96} metalness={0} />
  )
  // Planes are single-sided and face inward, so they vanish when orbiting outside the room.
  return (
    <group>
      <mesh position={[0, H / 2, -D / 2]} receiveShadow>
        <planeGeometry args={[W, H]} />
        {mat}
      </mesh>
      <mesh position={[0, H / 2, D / 2]} rotation={[0, Math.PI, 0]} receiveShadow>
        <planeGeometry args={[W, H]} />
        {mat}
      </mesh>
      <mesh position={[-W / 2, H / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[D, H]} />
        {mat}
      </mesh>
      <mesh position={[W / 2, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[D, H]} />
        {mat}
      </mesh>
    </group>
  )
}

function Skirting() {
  const { height: h, thickness: t } = SKIRTING
  const mat = <meshStandardMaterial color="#CFC8BA" roughness={0.7} />
  return (
    <group>
      <mesh position={[0, h / 2, -D / 2 + t / 2]} receiveShadow>
        <boxGeometry args={[W, h, t]} />
        {mat}
      </mesh>
      <mesh position={[0, h / 2, D / 2 - t / 2]} receiveShadow>
        <boxGeometry args={[W, h, t]} />
        {mat}
      </mesh>
      <mesh position={[-W / 2 + t / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[t, h, D]} />
        {mat}
      </mesh>
      <mesh position={[W / 2 - t / 2, h / 2, 0]} receiveShadow>
        <boxGeometry args={[t, h, D]} />
        {mat}
      </mesh>
    </group>
  )
}

function Ceiling() {
  return (
    <group>
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#FAF8F4" roughness={1} />
      </mesh>
      {/* Emissive light strips (visual only; real light comes from Lights in Showroom) */}
      {[-3, 2.5].map((z) => (
        <mesh key={z} position={[0, H - 0.03, z]}>
          <boxGeometry args={[8, 0.06, 0.26]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#FFF2DC"
            emissiveIntensity={2.4}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}

function Floor() {
  const map = useConcreteTexture()
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[W, D]} />
      <meshStandardMaterial map={map} color="#E2D9C9" roughness={0.86} metalness={0} />
    </mesh>
  )
}

export default function Room({ lowQuality = false }) {
  return (
    <group>
      <Floor />
      <Walls />
      <Skirting />
      <Ceiling />
      <ContactShadows
        position={[0, 0.012, 0]}
        opacity={0.38}
        scale={Math.max(W, D)}
        blur={2.6}
        far={3.5}
        resolution={lowQuality ? 256 : 512}
        color="#3a2f22"
      />
    </group>
  )
}
