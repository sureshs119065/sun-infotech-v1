import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import CarouselItem from './CarouselItem'
import Pedestals from './Pedestals'
import { layoutFor, neighbor } from './carouselLayouts'
import { useCameraStore } from '../store/cameraStore'
import { useCarouselStore } from '../store/carouselStore'

/* Carousel for one zone. Renders every product of the zone at its slot (laptops on the table,
   phones on the 3x3 shelves, accessories on hooks and in cubbies) and owns the input:
   - keys     : arrows move focus, Enter opens
   - wheel    : scroll glides focus
   - drag     : swipe / drag glides focus (touch and mouse)
   - hover    : desktop only, pointer near the left/right screen edge glides
   - tap/click: store mode -> fly to the zone; a non-focused item -> focus it; the focused item -> openProduct(id)
   Must be rendered inside the zone group (zone-local frame). */

const EDGE = { x: 0.8, every: 0.55 }
const isTyping = (t) => t && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName || '')

export default function ZoneCarousel({ zone, products, edgeGlide = zone !== 'accessories' }) {
  const gl = useThree((s) => s.gl)
  const mode = useCameraStore((s) => s.mode)
  const activeProduct = useCameraStore((s) => s.activeProduct)
  const productFocus = useCameraStore((s) => s.productFocus)
  const goZone = useCameraStore((s) => s.goZone)
  const openProduct = useCameraStore((s) => s.openProduct)
  const closeProduct = useCameraStore((s) => s.closeProduct)
  const storedFocus = useCarouselStore((s) => s.focus[zone])
  const setFocus = useCarouselStore((s) => s.setFocus)
  const registerActions = useCarouselStore((s) => s.registerActions)
  const unregisterActions = useCarouselStore((s) => s.unregisterActions)

  const root = useRef()
  const lastIndex = useRef(0)
  const seen = useRef(new Set())
  const mounted = useRef(false)
  const hoverCapable = useRef(false)
  const pointerIn = useRef(false)
  const edgeT = useRef(0)
  const registry = useRef(new Map())

  // The focused id. If it vanished (deleted live) the neighbour at the same index takes over.
  const ids = useMemo(() => layoutFor(zone, products, null).order, [zone, products])
  const wanted = ids.includes(storedFocus) ? storedFocus : ids[Math.min(lastIndex.current, ids.length - 1)] ?? null
  const layout = useMemo(() => layoutFor(zone, products, wanted), [zone, products, wanted])
  const focusId = layout.focusId

  const slotsRef = useRef(layout.slots)
  slotsRef.current = layout.slots
  const live = useRef({})
  live.current = { zone, products, ids, focusId, mode }

  useEffect(() => {
    lastIndex.current = Math.max(0, ids.indexOf(focusId))
    if (focusId && focusId !== storedFocus) setFocus(zone, focusId)
  }, [ids, focusId, storedFocus, zone, setFocus])

  // First mount renders items in place; anything mounted later (live insert, data arriving) grows in
  useEffect(() => {
    mounted.current = true
    hoverCapable.current = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  }, [])

  // World position of an item's centre when it is the focused one (camera close-up target)
  const worldCentre = useCallback((id) => {
    const { zone: z, products: ps } = live.current
    const t = layoutFor(z, ps, id).slots.get(id)
    const r = root.current
    if (!t || !r) return null
    r.updateWorldMatrix(true, false)
    const v = r.localToWorld(new THREE.Vector3(t.x, t.mid, t.z))
    return [v.x, v.y, v.z]
  }, [])

  const open = useCallback(
    (id) => {
      const { zone: z, ids: all } = live.current
      if (!id || !all.includes(id)) return
      setFocus(z, id)
      openProduct(id, { zone: z, focus: worldCentre(id) })
    },
    [openProduct, setFocus, worldCentre]
  )

  const go = useCallback(
    (dir) => {
      const { zone: z, ids: all, focusId: f } = live.current
      const next = neighbor(z, all, f, dir)
      if (next && next !== f) setFocus(z, next)
    },
    [setFocus]
  )

  const select = useCallback(
    (id) => {
      const { zone: z, focusId: f, mode: m } = live.current
      setFocus(z, id)
      if (m === 'store') goZone(z)
      else if (m === z && id === f) open(id)
    },
    [goZone, open, setFocus]
  )

  const setHover = useCallback(
    (on) => {
      const m = live.current.mode
      document.body.style.cursor = on && m !== 'product' ? 'pointer' : ''
    },
    []
  )

  // Let the DOM label (prev / next / open buttons) drive this carousel
  useEffect(() => {
    registerActions(zone, { go, open: () => open(live.current.focusId) })
    return () => unregisterActions(zone)
  }, [zone, go, open, registerActions, unregisterActions])

  // Opened from outside (deep link, 5B): focus the item and fly to it once we know where it is
  useEffect(() => {
    if (mode === 'product' && activeProduct && !productFocus && ids.includes(activeProduct)) open(activeProduct)
  }, [mode, activeProduct, productFocus, ids, open])

  // Product deleted live while open -> back to the zone
  useEffect(() => {
    if (mode === 'product' && activeProduct && seen.current.has(activeProduct) && !ids.includes(activeProduct)) closeProduct()
    ids.forEach((i) => seen.current.add(i))
  }, [ids, mode, activeProduct, closeProduct])

  // Keyboard, wheel and drag: only while the camera is in this zone
  useEffect(() => {
    if (mode !== zone) return
    const el = gl.domElement
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }

    const onKey = (e) => {
      if (isTyping(e.target) || useCameraStore.getState().uiOpen) return
      if (KEYS[e.key]) {
        e.preventDefault()
        go(KEYS[e.key])
      } else if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        e.preventDefault()
        open(live.current.focusId)
      }
    }

    let acc = 0
    let lock = 0
    const onWheel = (e) => {
      e.preventDefault()
      acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      const now = performance.now()
      if (Math.abs(acc) > 40 && now - lock > 140) {
        go(acc > 0 ? 'right' : 'left')
        acc = 0
        lock = now
      }
    }

    let drag = null
    const down = (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') return // mouse drag = look around (CameraRig)
      drag = { x: e.clientX, y: e.clientY, touch: true }
    }
    const move = (e) => {
      if (!drag) return
      const step = drag.touch ? 52 : 72
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (Math.abs(dx) > step) {
        go(dx < 0 ? 'right' : 'left') // content follows the finger
        drag.x = e.clientX
        drag.y = e.clientY
      } else if (zone === 'mobiles' && Math.abs(dy) > step) {
        go(dy < 0 ? 'down' : 'up')
        drag.x = e.clientX
        drag.y = e.clientY
      }
    }
    const up = () => (drag = null)
    const enter = () => (pointerIn.current = true)
    const leave = () => {
      pointerIn.current = false
      drag = null
    }

    window.addEventListener('keydown', onKey)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('keydown', onKey)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      pointerIn.current = false
    }
  }, [mode, zone, gl, go, open])

  // Hover glide: park the mouse near the left / right edge and the display keeps moving
  useFrame((state, delta) => {
    if (!edgeGlide || mode !== zone || !hoverCapable.current || !pointerIn.current) return
    const x = state.pointer.x
    if (Math.abs(x) < EDGE.x) {
      edgeT.current = 0
      return
    }
    edgeT.current += Math.min(delta, 0.05)
    if (edgeT.current > EDGE.every) {
      edgeT.current = 0
      go(x > 0 ? 'right' : 'left')
    }
  })

  const appear = mounted.current
  return (
    <group ref={root} name={`carousel-${zone}`}>
      {products.map((p) => (
        <CarouselItem key={p.id} product={p} zone={zone} registry={registry} slotsRef={slotsRef} appear={appear} onSelect={select} setHover={setHover} />
      ))}
      <Pedestals zone={zone} products={products} registry={registry} />
    </group>
  )
}

