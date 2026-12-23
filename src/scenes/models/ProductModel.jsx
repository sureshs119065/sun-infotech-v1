import { Component, Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mat, screenMat, glow, hash } from './kit'
import { resolveColor, shade, hasRGB, isTitanium } from './colorway'
import { wallpaper, photoScreen } from './screens'
import Laptop from './Laptop'
import DesktopSet from './DesktopSet'
import Smartphone from './Smartphone'
import Headphones from './Headphones'
import Smartwatch from './Smartwatch'
import PowerBank from './PowerBank'
import { MODEL_DIMENSIONS, MODEL_FILES, modelKind } from './dimensions'

/* Picks the right model for a product.
   <ProductModel product={p} scale={1} position={[x,y,z]} />
   - category / specs.type decide the procedural model (see dimensions.js)
   - if product.model_url exists the GLB is loaded and auto-fitted to the same nominal size
   - otherwise laptops, desktops and phones use the shared GLB in public/models
   - the procedural model is shown while a file loads and kept if it fails. */

function Procedural({ kind, product, scale, ...group }) {
  const colorway = product?.colorway
  const image = product?.images?.[0] || undefined // the real photo goes on the screen
  const seed = product?.id || product?.name // gives every product its own wallpaper
  switch (kind) {
    case 'laptop':
      return <Laptop colorway={colorway} image={image} seed={seed} scale={scale} {...group} />
    case 'desktop':
      return <DesktopSet colorway={colorway} image={image} seed={seed} scale={scale} {...group} />
    case 'allInOne':
      return <DesktopSet colorway={colorway} image={image} seed={seed} scale={scale} allInOne {...group} />
    case 'phone':
      return <Smartphone colorway={colorway} image={image} seed={seed} scale={scale} {...group} />
    case 'headphones':
      return <Headphones colorway={colorway} scale={scale} {...group} />
    case 'smartwatch':
      return <Smartwatch colorway={colorway} image={image} seed={seed} scale={scale} {...group} />
    default: {
      const mah = parseInt(String(product?.specs?.Capacity || '').replace(/\D/g, ''), 10) || 20000
      return <PowerBank colorway={colorway} scale={scale} capacity={mah} {...group} />
    }
  }
}

/* Built-in models: one mesh per "role", built once per kind and shared by every product.
   Only the materials differ between products (colour variant + screen picture). */
const prepared = new Map()

// Splits off the phone's back panel, which the file paints the same black as the front bezel.
function splitBack(g) {
  const p = g.attributes.position
  const front = [], back = []
  for (let i = 0; i < p.count; i += 3) {
    const isBack = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 < -0.0025 && g.attributes.normal.getZ(i) < -0.9
    ;(isBack ? back : front).push(i, i + 1, i + 2)
  }
  const pick = (ids) => {
    const out = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) {
      const data = new Float32Array(ids.length * a.itemSize)
      ids.forEach((id, n) => { for (let c = 0; c < a.itemSize; c++) data[n * a.itemSize + c] = a.getComponent(id, c) })
      out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize))
    }
    return out
  }
  return [pick(front), pick(back)]
}

function prepare(kind, scene) {
  if (prepared.has(kind)) return prepared.get(kind)
  scene.updateMatrixWorld(true)
  const groups = new Map()
  const add = (role, material, g) => {
    const key = role || material.uuid
    if (!groups.has(key)) groups.set(key, { role, material, list: [] })
    groups.get(key).list.push(g)
  }
  scene.traverse((o) => {
    if (!o.isMesh) return
    let top = o
    while (top.parent && top.parent !== scene) top = top.parent
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const name in g.attributes) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    g.applyMatrix4(o.matrixWorld)
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    const m = o.material.name
    if (o.name === 'Screen' || m === 'G_Screen') {
      // glTF UVs run top-down, canvas textures bottom-up: flip so photos are upright
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
      add('screen', o.material, g)
    } else if (m === 'G_Aluminium') add('body', o.material, g)
    else if (m === 'G_Glow') add('glow', o.material, g)
    else if (kind === 'desktop' && top.name === 'Tower' && m === 'G_DarkBody') add('tower', o.material, g)
    else if (kind === 'phone' && m === 'G_Black') {
      const [front, back] = splitBack(g)
      add(null, o.material, front)
      add('back', o.material, back)
    } else add(null, o.material, g)
  })
  const parts = [...groups.values()].map(({ role, material, list }) => ({ role, material, geometry: mergeGeometries(list) }))
  prepared.set(kind, parts)
  return parts
}

function variantMaterials(kind, product) {
  const colorway = product?.colorway
  const body = resolveColor(colorway)
  const ti = isTitanium(colorway)
  const rgb = hasRGB(colorway)
  const image = product?.images?.[0]
  const wp = image ? photoScreen(image, kind) : wallpaper(kind, hash(product?.id || product?.name || colorway))
  return {
    screen: screenMat(wp, kind === 'laptop' ? 0.85 : 0.9),
    body: kind === 'phone'
      ? mat(ti ? body : shade(body, -0.12), ti ? 0.35 : 0.3, ti ? 0.8 : 0.5)
      : mat(body, 0.38, 0.65),
    back: mat(body, ti ? 0.45 : 0.22, ti ? 0.3 : 0.05),
    tower: mat(rgb ? '#0c0c0d' : body, 0.45, 0.35),
    glow: rgb ? glow('#22ff7a', 2.4) : mat('#1a1a1c', 0.5, 0.3),
  }
}

function BuiltIn({ kind, product, scale, ...group }) {
  const { scene } = useGLTF(MODEL_FILES[kind], false, false) // no Draco / Meshopt: blocked by the CSP
  const gl = useThree((s) => s.gl)
  const parts = useMemo(() => prepare(kind, scene), [kind, scene])
  const materials = variantMaterials(kind, product)
  useEffect(() => { gl.shadowMap.needsUpdate = true }, [gl])
  return (
    <group scale={scale} dispose={null} {...group}>
      {parts.map(({ role, material, geometry }, i) => (
        <mesh key={i} geometry={geometry} material={materials[role] || material} castShadow={role !== 'screen' && !material.transparent} />
      ))}
    </group>
  )
}

// Uploaded GLB: scaled to fit the nominal box, centred on x/z, sitting on y = 0.
function Glb({ url, kind, scale, ...group }) {
  const { scene } = useGLTF(url, false, false)
  const { object, fit } = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((o) => {
      if (o.isMesh) o.castShadow = true
    })
    const box = new THREE.Box3().setFromObject(clone)
    const size = box.getSize(new THREE.Vector3())
    const dim = MODEL_DIMENSIONS[kind]
    const f = Math.min(dim.w / (size.x || 1), dim.h / (size.y || 1), dim.d / (size.z || 1))
    const c = box.getCenter(new THREE.Vector3())
    clone.position.set(-c.x, -box.min.y, -c.z) // centre, then drop onto the floor of the slot
    return { object: clone, fit: f }
  }, [scene, kind])
  return (
    <group scale={scale * fit} dispose={null} {...group}>
      <primitive object={object} />
    </group>
  )
}

class GlbBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('[ProductModel] GLB failed, using procedural model:', error?.message || error)
  }
  componentDidUpdate(prev) {
    if (prev.url !== this.props.url && this.state.failed) this.setState({ failed: false })
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export default function ProductModel({ product, scale = 1, ...group }) {
  const kind = modelKind(product)
  const procedural = <Procedural kind={kind} product={product} scale={scale} {...group} />
  const url = product?.model_url || MODEL_FILES[kind]
  if (!url) return procedural
  return (
    <GlbBoundary url={url} fallback={procedural}>
      <Suspense fallback={procedural}>
        {product?.model_url
          ? <Glb url={url} kind={kind} scale={scale} {...group} />
          : <BuiltIn kind={kind} product={product} scale={scale} {...group} />}
      </Suspense>
    </GlbBoundary>
  )
}

export { Laptop, DesktopSet, Smartphone, Headphones, Smartwatch, PowerBank }
