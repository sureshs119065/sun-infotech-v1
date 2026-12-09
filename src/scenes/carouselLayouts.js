import { LAPTOP_TABLE, ACC_HOOKS, mobileSlot, cubbySlot, hookSlot } from './roomConfig'
import { MODEL_DIMENSIONS, modelKind } from './models/dimensions'
import { zoneForCategory } from '../store/cameraStore'

/* Pure layout maths for the three product zones (zone-local metres, no three.js).
   layoutFor(zone, products, focusId) -> { order, focusId, slots: Map(id -> slot) }
   slot = { x, y, z, scale, rx, visible, focused, mid }  (origin of every model = bottom-centre)
   `scale` is the final group scale (display size x focus grow x edge fade). */

export const GROW = 1.35 // focused item scale-up
// Display scale per model kind: showroom pieces are drawn larger than life so they read at 360px
export const DISPLAY = { laptop: 1.5, desktop: 0.8, allInOne: 0.95, phone: 2.2, headphones: 1.5, smartwatch: 3.2, powerbank: 2.4 }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const kindOf = (p) => modelKind(p)

export function groupByZone(products) {
  const out = { laptops: [], mobiles: [], accessories: [] }
  for (const p of products || []) {
    const z = zoneForCategory(p.category)
    if (out[z]) out[z].push(p)
  }
  return out
}

function slot(kind, o) {
  const s = o.scale
  return {
    x: o.x,
    y: o.y,
    z: o.z,
    scale: s,
    rx: o.rx || 0,
    visible: s > 0.02,
    focused: Boolean(o.focused),
    mid: o.y + (MODEL_DIMENSIONS[kind].h * s) / 2, // item centre height (camera close-up target)
  }
}

/* ---------------- Zone 1: laptops + desktops glide along the oak table ---------------- */
const LAP_GAP = 0.12
const LAP_HALF = LAPTOP_TABLE.width / 2 - 0.25

function layoutLaptops(products, focusId) {
  const items = products.map((p) => {
    const kind = kindOf(p)
    const s = DISPLAY[kind]
    return { p, kind, s, w: MODEL_DIMENSIONS[kind].w * s }
  })
  let cursor = 0
  for (const it of items) {
    it.c = cursor + it.w / 2
    cursor += it.w + LAP_GAP
  }
  const fi = Math.max(0, items.findIndex((it) => it.p.id === focusId))
  const slots = new Map()
  if (!items.length) return slots
  const f = items[fi]
  const push = (f.w * (GROW - 1)) / 2 + 0.08 // room for the grown focused item
  items.forEach((it, i) => {
    const x = it.c - f.c + (i > fi ? push : i < fi ? -push : 0)
    const fade = clamp((LAP_HALF - Math.abs(x)) / 0.5, 0, 1) // shrinks away at the table ends
    const focused = i === fi
    slots.set(
      it.p.id,
      slot(it.kind, {
        x,
        y: LAPTOP_TABLE.topY,
        z: LAPTOP_TABLE.centerZ + 0.06 + (focused ? 0.06 : 0),
        scale: it.s * (focused ? GROW : 1) * fade,
        focused,
      })
    )
  })
  return slots
}

/* ---------------- Zone 2: phones, column-major 3x3 window over the shelves ---------------- */
function layoutMobiles(products, focusId) {
  const n = products.length
  const fi = Math.max(0, products.findIndex((p) => p.id === focusId))
  const cols = Math.ceil(n / 3)
  const start = clamp(Math.floor(fi / 3) - 1, 0, Math.max(0, cols - 3)) // focus column stays mid when it can
  const slots = new Map()
  products.forEach((p, i) => {
    const col = Math.floor(i / 3)
    const row = i % 3
    const c = col - start
    const inWindow = c >= 0 && c <= 2
    const base = mobileSlot(row, clamp(c, 0, 2))
    const x = (c - 1) * 1.1 // = MOBILE_COL_X inside the window; items outside slide in/out from the sides
    const focused = i === fi
    slots.set(
      p.id,
      slot('phone', {
        x,
        y: base[1],
        z: base[2] + (focused ? 0.1 : 0),
        scale: inWindow ? DISPLAY.phone * (focused ? GROW : 1) : 0,
        rx: focused ? -0.04 : -0.1, // leans back on the shelf, stands up when focused
        focused,
      })
    )
  })
  return slots
}

/* ---------------- Zone 3: headphones on hooks, the rest in cubbies (paged if full) ---------------- */
const HOOK_CAP = ACC_HOOKS.count
const CUBBY_CAP = 12

export function splitAccessories(products) {
  const hooks = []
  const cubbies = []
  for (const p of products) (kindOf(p) === 'headphones' ? hooks : cubbies).push(p)
  return { hooks, cubbies }
}

function layoutAccessories(products, focusId) {
  const { hooks, cubbies } = splitAccessories(products)
  const fh = hooks.findIndex((p) => p.id === focusId)
  const fc = cubbies.findIndex((p) => p.id === focusId)
  const hookPage = fh >= 0 ? Math.floor(fh / HOOK_CAP) : 0
  const cubbyPage = fc >= 0 ? Math.floor(fc / CUBBY_CAP) : 0
  const slots = new Map()

  hooks.forEach((p, i) => {
    const kind = kindOf(p)
    const on = Math.floor(i / HOOK_CAP) === hookPage
    const focused = p.id === focusId
    const sc = on ? DISPLAY[kind] * (focused ? GROW : 1) : 0
    const [hx, hy] = hookSlot(i % HOOK_CAP)
    // headband apex rests on the hook tip (apex is 0.135 above the model origin)
    slots.set(p.id, slot(kind, { x: hx, y: hy + 0.03 - 0.135 * sc, z: 0.2 + (focused ? 0.18 : 0), scale: sc, focused }))
  })
  cubbies.forEach((p, i) => {
    const kind = kindOf(p)
    const on = Math.floor(i / CUBBY_CAP) === cubbyPage
    const focused = p.id === focusId
    const k = i % CUBBY_CAP
    const [cx, cy, cz] = cubbySlot(Math.floor(k / 4), k % 4)
    slots.set(
      p.id,
      slot(kind, { x: cx, y: cy, z: cz + (focused ? 0.16 : 0), scale: on ? DISPLAY[kind] * (focused ? GROW : 1) : 0, focused })
    )
  })
  return slots
}

/* Focus order = the order the arrow keys walk through. */
export function orderFor(zone, products) {
  if (zone === 'accessories') {
    const { hooks, cubbies } = splitAccessories(products)
    return [...hooks, ...cubbies].map((p) => p.id)
  }
  return products.map((p) => p.id)
}

export function layoutFor(zone, products, focusId) {
  const order = orderFor(zone, products)
  const fid = order.includes(focusId) ? focusId : order[0] ?? null
  const fn = zone === 'laptops' ? layoutLaptops : zone === 'mobiles' ? layoutMobiles : layoutAccessories
  return { order, focusId: fid, slots: fn(products, fid) }
}

/* Next focus id for an arrow / swipe. dir: 'left' | 'right' | 'up' | 'down'.
   Phones are column-major: left/right change column, up/down change shelf. */
export function neighbor(zone, order, focusId, dir) {
  const n = order.length
  if (!n) return null
  const i = order.indexOf(focusId)
  if (i < 0) return order[0]
  if (zone === 'mobiles') {
    if (dir === 'left') return order[i - 3 >= 0 ? i - 3 : i]
    if (dir === 'right') {
      if (i + 3 < n) return order[i + 3]
      return Math.floor(i / 3) < Math.floor((n - 1) / 3) ? order[n - 1] : order[i] // short last column
    }
    if (dir === 'up') return order[i % 3 > 0 ? i - 1 : i]
    if (dir === 'down') return order[i % 3 < 2 && i + 1 < n ? i + 1 : i]
    return order[i]
  }
  const d = dir === 'left' || dir === 'up' ? -1 : 1
  return order[clamp(i + d, 0, n - 1)]
}
