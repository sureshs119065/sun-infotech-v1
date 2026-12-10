import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { create } from 'zustand'
import { useCameraStore } from '../store/cameraStore'
import { dragState } from '../store/playerStore'

const RANGE = 8 // metres from the camera
const CENTRE = new THREE.Vector2()
const useAim = create(() => ({ locked: false, label: null }))
const ZONES = { laptops: 'Laptops & Desktops', mobiles: 'Mobiles', accessories: 'Accessories', services: 'Service Desk' }

const visible = (o) => {
  for (; o; o = o.parent) if (!o.visible) return false
  return true
}

// A product wins over the big zone box in front of it; otherwise the nearest clickable object.
function pick(hits) {
  let other = null
  for (const hit of hits) {
    if (hit.distance > RANGE || !visible(hit.object)) continue
    let o = hit.object
    while (o && !o.__r3f?.handlers?.onClick) o = o.parent
    if (!o || o.userData.floor) continue
    const target = { owner: o, hit }
    if (o.userData.product) return target
    other ||= target
  }
  return other
}

const event = (t) => ({ object: t.hit.object, eventObject: t.owner, point: t.hit.point, distance: t.hit.distance, delta: 0, stopPropagation() {} })

function labelFor({ owner }) {
  if (owner.userData.product) return owner.userData.product.name
  return ZONES[owner.userData.zone] || owner.userData.label || 'Open'
}

// Inside <Canvas>: centre ray at 20 Hz while the pointer is locked.
export function CrosshairProbe() {
  const get = useThree((s) => s.get)
  const ray = useRef(new THREE.Raycaster())
  const aim = useRef(null)
  const wait = useRef(0)
  const locked = useAim((s) => s.locked)

  const setTarget = (next) => {
    const prev = aim.current
    aim.current = next
    if (prev?.owner === next?.owner) return
    if (prev) prev.owner.__r3f?.handlers?.onPointerOut?.(event(prev)) // the objects' own hover highlight
    if (next) next.owner.__r3f.handlers.onPointerOver?.(event(next))
    useAim.setState({ label: next ? labelFor(next) : null })
  }

  useEffect(() => {
    const change = () => useAim.setState({ locked: !!document.pointerLockElement })
    document.addEventListener('pointerlockchange', change)
    return () => document.removeEventListener('pointerlockchange', change)
  }, [])

  useEffect(() => {
    if (!locked) return
    // the frozen cursor position must not hover or click anything
    get().setEvents({ enabled: false })
    const open = () => {
      const t = aim.current
      if (!t) return false
      const p = t.owner.userData.product
      const cs = useCameraStore.getState()
      if (cs.mode !== 'store') return false
      if (p) cs.openProduct(p.id, { zone: p.zone })
      else {
        const until = dragState.until
        dragState.until = 0 // click handlers ignore taps while looking around
        t.owner.__r3f?.handlers?.onClick?.(event(t))
        dragState.until = until
      }
      return true
    }
    const down = (e) => { if (e.button === 0) open() }
    const key = (e) => {
      if (e.repeat || (e.code !== 'KeyE' && e.key !== 'Enter') || !open()) return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    document.addEventListener('mousedown', down)
    window.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key, true)
      setTarget(null)
      get().setEvents({ enabled: true })
    }
  }, [locked, get])

  useFrame(({ camera, internal }, delta) => {
    if (!locked || (wait.current += delta) < 0.05) return
    wait.current = 0
    ray.current.setFromCamera(CENTRE, camera)
    setTarget(pick(ray.current.intersectObjects(internal.interaction, true)))
  })
  return null
}

// DOM overlay: centre dot + name of the target.
export function CrosshairHud() {
  const locked = useAim((s) => s.locked)
  const label = useAim((s) => s.label)
  if (!locked) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      <span aria-hidden="true" className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${label ? 'h-3 w-3 bg-brand-dark' : 'h-1.5 w-1.5 bg-ink'}`} />
      <div role="status" className="absolute inset-x-0 top-1/2 mt-5 flex justify-center">
        {label && <p className="glass-pill px-4 py-2 text-sm font-semibold text-ink">{label} · Click or E</p>}
      </div>
    </div>
  )
}
