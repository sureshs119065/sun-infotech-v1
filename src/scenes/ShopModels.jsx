import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { create } from 'zustand'
import ErrorBoundary from '../components/ErrorBoundary'
import StaticMerge from './perf/StaticMerge'

/* Blender models from public/models. The room loads first, the furniture after it.
   Draco and Meshopt stay off: the CSP blocks their decoders. */
const url = (file) => `${import.meta.env.BASE_URL}models/${file}.glb`
export const MODELS = {
  room: url('room'),
  laptopTable: url('laptop-table'),
  mobileWall: url('mobile-wall'),
  accessoryUnit: url('accessory-unit'),
  serviceDesk: url('service-desk'),
}

const useRoomState = create(() => ({ settled: false })) // loaded OR failed
let furnitureRequested = false
function settleRoom() {
  if (!furnitureRequested) {
    furnitureRequested = true
    Object.values(MODELS).filter((u) => u !== MODELS.room).forEach((u) => useGLTF.preload(u, false, false))
  }
  useRoomState.setState({ settled: true })
}
useGLTF.preload(MODELS.room, false, false)

const noRay = () => null

// One mesh per material (and per `bucket`), built once per file: far fewer draw calls than one per part.
const cache = new Map()
function compact(file, scene, bucket) {
  if (cache.has(file)) return cache.get(file)
  scene.updateMatrixWorld(true)
  const groups = new Map()
  scene.traverse((o) => {
    if (!o.isMesh) return
    let named = o
    while (named.parent && named.parent !== scene) named = named.parent
    const tag = bucket?.(named.name) ?? ''
    const key = `${tag}|${o.material.uuid}`
    if (!groups.has(key)) groups.set(key, { tag, material: o.material, parts: [] })
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    for (const name in g.attributes) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
    groups.get(key).parts.push(g.applyMatrix4(o.matrixWorld))
  })
  const out = [...groups.values()].map(({ tag, material, parts }) => {
    const geometry = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return { tag, material, geometry }
  })
  cache.set(file, out)
  return out
}

function Model({ file, bucket, transforms, shadows = true, clickable = false, onReady }) {
  const { scene } = useGLTF(file, false, false)
  const gl = useThree((s) => s.gl)
  const parts = useMemo(() => compact(file, scene, bucket), [file, scene, bucket])
  useEffect(() => {
    gl.shadowMap.needsUpdate = true // shadows are baked on demand, so ask for a new bake
    onReady?.()
    return () => { gl.shadowMap.needsUpdate = true }
  }, [gl, onReady])
  return parts.map(({ tag, material, geometry }, i) => (
    <mesh
      key={i}
      geometry={geometry}
      material={material}
      {...transforms?.[tag]}
      castShadow={shadows && !material.transparent}
      receiveShadow
      {...(clickable ? null : { raycast: noRay })}
      dispose={null}
    />
  ))
}

/* Shows `fallback` (the old code-made shapes) while loading or on error.
   Everything is named "dynamic" so the outer StaticMerge leaves it alone: otherwise a merged copy
   of the fallback would stay on screen after the model arrives. */
function Swap({ fallback, merge, onError, children }) {
  const old = <group name="dynamic">{merge ? <StaticMerge>{fallback}</StaticMerge> : fallback}</group>
  return (
    <group name="dynamic">
      <ErrorBoundary fallback={<Failed onError={onError}>{old}</Failed>}>
        <Suspense fallback={old}>{children}</Suspense>
      </ErrorBoundary>
    </group>
  )
}

function Failed({ onError, children }) {
  useEffect(() => { onError?.() }, [onError])
  return children
}

export function RoomModel({ fallback }) {
  return (
    <Swap fallback={fallback} merge onError={settleRoom}>
      {/* no cast shadows: the ceiling would black out the whole shop */}
      <Model file={MODELS.room} shadows={false} onReady={settleRoom} />
    </Swap>
  )
}

export function Furniture({ file, fallback, merge = true, children, ...props }) {
  const roomSettled = useRoomState((s) => s.settled)
  if (!roomSettled) return <group name="dynamic">{merge ? <StaticMerge>{fallback}</StaticMerge> : fallback}</group>
  return (
    <Swap fallback={fallback} merge={merge}>
      <Model file={file} {...props} />
      {children}
    </Swap>
  )
}
