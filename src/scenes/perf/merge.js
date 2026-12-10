import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const noRay = () => null
const bake = (mesh, matrix) => {
  const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
  return g.applyMatrix4(matrix)
}
// plain untextured paints can share one vertex-coloured material, whatever their colour
const paint = (m) => m.type === 'MeshStandardMaterial' && !m.map && !m.vertexColors && !m.emissive.getHex()
const key = (o) => {
  const m = o.material
  if (paint(m)) return ['paint', Math.round(m.roughness * 2.5), Math.round(m.metalness * 2), m.flatShading, m.side, o.castShadow, o.receiveShadow, o.renderOrder].join('|')
  return [m.type, m.color?.getHex(), m.roughness, m.metalness, m.map?.uuid, m.emissive?.getHex(), m.emissiveIntensity,
    m.flatShading, m.toneMapped, m.side, m.polygonOffsetFactor, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(o.geometry.attributes).includes('uv')].join('|')
}

// Merges opaque static meshes that look identical. Returns an undo function.
export function mergeStatic(root) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const groups = new Map()
  // dynamic content (signs, carousels) and interactive meshes are left untouched
  const walk = (o, visit) => {
    if (!o.visible || o.name === 'dynamic' || o.name.startsWith('carousel-') || o.__r3f?.eventCount) return
    visit(o)
    o.children.forEach((c) => walk(c, visit))
  }
  walk(root, (o) => {
    if (!o.isMesh || !o.material.visible) return
    o.raycast = noRay
    if (o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.transparent || o.children.length) return
    const k = key(o)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(o)
  })
  const added = [], hidden = []
  groups.forEach((list) => {
    if (list.length < 2) return
    const parts = list.map((o) => bake(o, inv.clone().multiply(o.matrixWorld)))
    const [first] = list
    const vc = paint(first.material)
    if (vc) parts.forEach((p, i) => {
      p.deleteAttribute('uv')
      const color = new Float32Array(p.attributes.position.count * 3)
      for (let j = 0; j < color.length; j += 3) list[i].material.color.toArray(color, j)
      p.setAttribute('color', new THREE.BufferAttribute(color, 3))
    })
    const geo = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    if (!geo) return
    const material = vc ? first.material.clone() : first.material
    if (vc) { material.color.set('#ffffff'); material.vertexColors = true }
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = first.castShadow
    mesh.receiveShadow = first.receiveShadow
    mesh.renderOrder = first.renderOrder
    mesh.raycast = noRay
    mesh.matrixAutoUpdate = false
    root.add(mesh)
    added.push(mesh)
    list.forEach((o) => { o.visible = false; hidden.push(o) })
  })
  return () => {
    added.forEach((m) => { root.remove(m); m.geometry.dispose(); if (m.material.vertexColors) m.material.dispose() })
    hidden.forEach((o) => (o.visible = true))
  }
}

let skinMat
// Turns a rig made of groups + meshes into ONE skinned draw call; the animated groups act as bones.
export function mergeRig(root) {
  skinMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  const bones = [], parts = [], meshes = []
  root.traverse((o) => { if (o.isMesh && o.parent.name !== 'blob') meshes.push(o) })
  meshes.forEach((o) => {
    let b = bones.indexOf(o.parent)
    if (b < 0) b = bones.push(o.parent) - 1
    o.updateMatrix()
    const g = bake(o, o.matrix)
    g.deleteAttribute('uv')
    const n = g.attributes.position.count
    const color = new Float32Array(n * 3), index = new Uint16Array(n * 4), weight = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) {
      o.material.color.toArray(color, i * 3)
      index[i * 4] = b
      weight[i * 4] = 1
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
    parts.push(g)
    o.visible = false
  })
  const skin = new THREE.SkinnedMesh(mergeGeometries(parts), skinMat)
  parts.forEach((p) => p.dispose())
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()))
  skin.bind(skeleton, new THREE.Matrix4())
  skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3)
  skin.raycast = noRay
  root.add(skin)
  return () => {
    root.remove(skin)
    skin.geometry.dispose()
    skeleton.dispose()
    meshes.forEach((o) => (o.visible = true))
  }
}
