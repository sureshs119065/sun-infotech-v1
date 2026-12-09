import { Component, Suspense, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import Laptop from './Laptop'
import DesktopSet from './DesktopSet'
import Smartphone from './Smartphone'
import Headphones from './Headphones'
import Smartwatch from './Smartwatch'
import PowerBank from './PowerBank'
import { MODEL_DIMENSIONS, modelKind } from './dimensions'

/* Picks the right model for a product.
   <ProductModel product={p} scale={1} position={[x,y,z]} />
   - category / specs.type decide the procedural model (see dimensions.js)
   - if product.model_url exists the GLB is loaded and auto-fitted to the same nominal size,
     with the procedural model shown while it loads and kept if the file fails. */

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

// Uploaded GLB: scaled to fit the nominal box, centred on x/z, sitting on y = 0.
function Glb({ url, kind, scale, ...group }) {
  const { scene } = useGLTF(url)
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
  if (!product?.model_url) return procedural
  return (
    <GlbBoundary url={product.model_url} fallback={procedural}>
      <Suspense fallback={procedural}>
        <Glb url={product.model_url} kind={kind} scale={scale} {...group} />
      </Suspense>
    </GlbBoundary>
  )
}

export { Laptop, DesktopSet, Smartphone, Headphones, Smartwatch, PowerBank }
