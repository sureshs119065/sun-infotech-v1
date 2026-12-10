import * as THREE from 'three'

// Cheap fake contact shadow for moving characters: ONE shared geometry + material + baked radial texture.
// Place as a child of the character's root group at floor level: <BlobShadow radius={0.35} />
let geo, mat
function shared() {
  if (!geo) {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    r.addColorStop(0, 'rgba(40,30,20,0.55)')
    r.addColorStop(0.55, 'rgba(40,30,20,0.25)')
    r.addColorStop(1, 'rgba(40,30,20,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 64, 64)
    const t = new THREE.CanvasTexture(c)
    geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })
  }
  return [geo, mat]
}

export default function BlobShadow({ radius = 0.35, y = 0.014 }) {
  const [g, m] = shared()
  return <mesh geometry={g} material={m} position={[0, y, 0]} scale={[radius * 2, 1, radius * 2]} raycast={() => null} renderOrder={1} />
}
