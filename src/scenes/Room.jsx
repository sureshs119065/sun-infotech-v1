import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoomModel } from './ShopModels'
import { ROOM, SKIRTING, COLORS, COLLIDERS } from './roomConfig'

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


// Baked (canvas, one-off) floor AO + roughness: soft contact shadow under every zone unit, darker wall edges,
// and a glossier polished cross-path where customers walk. Costs nothing per frame.
const BAKE = 512
const toPx = (v) => ((v + ROOM.width / 2) / ROOM.width) * BAKE
function useFloorBake() {
  const maps = useMemo(() => {
    const mk = () => {
      const c = document.createElement('canvas')
      c.width = c.height = BAKE
      return c
    }
    // --- AO (red channel) ---
    const ao = mk()
    const a = ao.getContext('2d')
    a.fillStyle = '#fff'
    a.fillRect(0, 0, BAKE, BAKE)
    const edge = 46
    ;[[0, 0, BAKE, 0, 0, edge], [0, BAKE, BAKE, BAKE, 0, BAKE - edge], [0, 0, 0, BAKE, edge, 0], [BAKE, 0, BAKE, BAKE, BAKE - edge, 0]].forEach(([x0, y0, x1, y1, ex, ey], i) => {
      const gr = i < 2 ? a.createLinearGradient(0, y0, 0, ey) : a.createLinearGradient(x0, 0, ex, 0)
      gr.addColorStop(0, 'rgba(60,48,34,0.55)')
      gr.addColorStop(1, 'rgba(60,48,34,0)')
      a.fillStyle = gr
      if (i === 0) a.fillRect(0, 0, BAKE, edge)
      else if (i === 1) a.fillRect(0, BAKE - edge, BAKE, edge)
      else if (i === 2) a.fillRect(0, 0, edge, BAKE)
      else a.fillRect(BAKE - edge, 0, edge, BAKE)
    })
    const OFF = 2000
    a.save()
    a.shadowColor = 'rgba(40,30,20,0.6)'
    a.shadowBlur = 34
    a.shadowOffsetX = OFF
    a.fillStyle = '#000'
    COLLIDERS.forEach(([x0, z0, x1, z1]) => a.fillRect(toPx(x0) - OFF, toPx(z0), toPx(x1) - toPx(x0), toPx(z1) - toPx(z0)))
    a.restore()
    // --- roughness (green channel): 0.88 matte base, ~0.42 polished along the cross path ---
    const ro = mk()
    const r = ro.getContext('2d')
    r.fillStyle = 'rgb(225,225,225)'
    r.fillRect(0, 0, BAKE, BAKE)
    r.save()
    r.shadowColor = 'rgb(105,105,105)'
    r.shadowBlur = 40
    r.shadowOffsetX = OFF
    r.fillStyle = 'rgb(105,105,105)'
    r.fillRect(toPx(-0.9) - OFF, toPx(-5), toPx(0.9) - toPx(-0.9), toPx(4.6) - toPx(-5)) // north-south
    r.fillRect(toPx(-5.6) - OFF, toPx(-2.9), toPx(5.6) - toPx(-5.6), toPx(-1.5) - toPx(-2.9)) // east-west
    r.restore()
    const t = (cv, srgb) => {
      const x = new THREE.CanvasTexture(cv)
      x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      return x
    }
    return { ao: t(ao), rough: t(ro) }
  }, [])
  useEffect(() => () => { maps.ao.dispose(); maps.rough.dispose() }, [maps])
  return maps
}

// Soft wall shading baked into one shared texture: darker at the skirting, a gentle fall-off at the ceiling and corners.
function useWallBake() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 256
    const g = c.getContext('2d')
    const v = g.createLinearGradient(0, 256, 0, 0) // bottom -> top
    v.addColorStop(0, '#B9B1A4')
    v.addColorStop(0.1, '#E9E4DA')
    v.addColorStop(0.55, '#FFFFFF')
    v.addColorStop(0.93, '#F4EFE6')
    v.addColorStop(1, '#DDD5C7')
    g.fillStyle = v
    g.fillRect(0, 0, 64, 256)
    const h = g.createLinearGradient(0, 0, 64, 0)
    h.addColorStop(0, 'rgba(120,104,82,0.22)')
    h.addColorStop(0.12, 'rgba(120,104,82,0)')
    h.addColorStop(0.88, 'rgba(120,104,82,0)')
    h.addColorStop(1, 'rgba(120,104,82,0.22)')
    g.fillStyle = h
    g.fillRect(0, 0, 64, 256)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

// Baked reflection of the two ceiling light strips (one-off 256 px canvas, used as the floor's emissiveMap):
// a cheap stand-in for a real mirror pass. Costs no extra draw call and no per-frame work.
function useReflectionBake() {
  const tex = useMemo(() => {
    const S = 256
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    g.fillStyle = '#000'
    g.fillRect(0, 0, S, S)
    const px = (v) => ((v + W / 2) / W) * S
    ;[-3, 2.5].forEach((z) => {
      for (let k = 0; k < 8; k++) {
        const grow = k * 2.2
        g.fillStyle = `rgba(255,236,205,${0.1 + (7 - k) * 0.012})`
        g.fillRect(px(-3.6) - grow * 2, px(z) - 3 - grow, px(3.6) - px(-3.6) + grow * 4, 6 + grow * 2)
      }
    })
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

function Walls() {
  const wallMap = useWallBake()
  const mat = (
    <meshStandardMaterial map={wallMap} color={COLORS.offwhite} roughness={0.92} metalness={0} />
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
            emissiveIntensity={2.8}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}

function Floor() {
  const map = useConcreteTexture()
  const { ao, rough } = useFloorBake()
  const refl = useReflectionBake()
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[W, D]} />
      <meshStandardMaterial
        map={map}
        aoMap={ao}
        aoMapIntensity={1}
        roughnessMap={rough}
        color="#E6DDCD"
        roughness={1}
        metalness={0.06}
        envMapIntensity={1.35} /* glossy look from the shared local environment (no mirror render pass) */
        emissive="#FFF2DC"
        emissiveMap={refl}
        emissiveIntensity={0.45}
      />
    </mesh>
  )
}

// Contact shadows: floor AO is baked (useFloorBake); characters use BlobShadow (scenes/BlobShadow.jsx).
// The old ContactShadows re-rendered the scene every frame and was removed.
function ShapeRoom() {
  return (
    <group>
      <Floor />
      <Walls />
      <Skirting />
      <Ceiling />
    </group>
  )
}

export default function Room() {
  return <RoomModel fallback={<ShapeRoom />} />
}
