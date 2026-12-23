import { COLLIDERS, PLAYER_BOUNDS, PLAYER_RADIUS } from '../roomConfig'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Keeps m.x / m.z inside the room and pushes the circle out of every collider (slides along walls).
export function resolve(m, r = PLAYER_RADIUS) {
  m.x = clamp(m.x, -PLAYER_BOUNDS, PLAYER_BOUNDS)
  m.z = clamp(m.z, -PLAYER_BOUNDS, PLAYER_BOUNDS)
  for (let i = 0; i < COLLIDERS.length; i++) {
    const [x0, z0, x1, z1] = COLLIDERS[i]
    const cx = clamp(m.x, x0, x1)
    const cz = clamp(m.z, z0, z1)
    const dx = m.x - cx
    const dz = m.z - cz
    const d2 = dx * dx + dz * dz
    if (d2 >= r * r) continue
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2)
      m.x = cx + (dx / d) * r
      m.z = cz + (dz / d) * r
    } else {
      const l = m.x - x0, rt = x1 - m.x, t = m.z - z0, b = z1 - m.z
      const min = Math.min(l, rt, t, b)
      if (min === l) m.x = x0 - r
      else if (min === rt) m.x = x1 + r
      else if (min === t) m.z = z0 - r
      else m.z = z1 + r
    }
  }
}

/* Moves m by its wanted velocity (vx, vz), pushes out of walls and furniture, then
   - removes the velocity component that points into the obstacle (the customer slides along the wall tangent),
   - writes the ACTUAL velocity (avx, avz, speed; lightly smoothed) used for idle / walk and for facing.
   Returns the raw displacement speed of this frame (m/s). No allocations. */
export function moveAndSlide(m, dt, r = PLAYER_RADIUS) {
  if (!(dt > 0)) return 0
  const px = m.x
  const pz = m.z
  const ux = px + m.vx * dt
  const uz = pz + m.vz * dt
  m.x = ux
  m.z = uz
  resolve(m, r)
  const cx = m.x - ux
  const cz = m.z - uz
  const cl = Math.hypot(cx, cz)
  if (cl > 1e-5) {
    const nx = cx / cl
    const nz = cz / cl
    const vn = m.vx * nx + m.vz * nz
    if (vn < 0) { m.vx -= vn * nx; m.vz -= vn * nz }
  }
  const rx = (m.x - px) / dt
  const rz = (m.z - pz) / dt
  const k = 1 - Math.exp(-dt / 0.06)
  m.avx += (rx - m.avx) * k
  m.avz += (rz - m.avz) * k
  m.speed = Math.hypot(m.avx, m.avz)
  return Math.hypot(rx, rz)
}

/* Third-person spring arm: how much of the segment focus -> camera is free (0.15 .. 1).
   Keeps the camera inside the room and in front of the furniture blocks. */
export function armLength(tx, tz, px, pz, pad = 0.25) {
  const B = 6.75
  const dx = px - tx
  const dz = pz - tz
  let tmax = 1
  if (dx > 1e-6) tmax = Math.min(tmax, (B - tx) / dx)
  else if (dx < -1e-6) tmax = Math.min(tmax, (-B - tx) / dx)
  if (dz > 1e-6) tmax = Math.min(tmax, (B - tz) / dz)
  else if (dz < -1e-6) tmax = Math.min(tmax, (-B - tz) / dz)
  for (let i = 0; i < COLLIDERS.length; i++) {
    const [x0, z0, x1, z1] = COLLIDERS[i]
    let t0 = 0
    let t1 = tmax
    let miss = false
    for (const [o, d, lo, hi] of [[tx, dx, x0 - pad, x1 + pad], [tz, dz, z0 - pad, z1 + pad]]) {
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) miss = true
      } else {
        const a = (lo - o) / d
        const b = (hi - o) / d
        t0 = Math.max(t0, Math.min(a, b))
        t1 = Math.min(t1, Math.max(a, b))
      }
    }
    if (!miss && t0 > 0 && t0 <= t1 && t0 < tmax) tmax = t0
  }
  return Math.max(0.15, tmax * 0.96)
}

// True when the segment a -> b stays outside every collider grown by pad
function clear(ax, az, bx, bz, pad) {
  for (const [x0, z0, x1, z1] of COLLIDERS) {
    let t0 = 0, t1 = 1, hit = true
    for (const [o, d, lo, hi] of [[ax, bx - ax, x0 - pad, x1 + pad], [az, bz - az, z0 - pad, z1 + pad]]) {
      if (Math.abs(d) < 1e-6) { if (o <= lo || o >= hi) hit = false }
      else {
        const u = (lo - o) / d, v = (hi - o) / d
        t0 = Math.max(t0, Math.min(u, v))
        t1 = Math.min(t1, Math.max(u, v))
      }
    }
    if (hit && t0 < t1) return false
  }
  return true
}

/* Shortest walk around furniture and offer stands (visibility graph over collider corners).
   Returns [[x, z], ...] without the start, or null. Allocates: call only when picking a new destination. */
export function findPath(ax, az, bx, bz, pad = 0.38) {
  const c = pad + 0.07
  const nodes = [[ax, az], [bx, bz]]
  for (const [x0, z0, x1, z1] of COLLIDERS)
    for (const p of [[x0 - c, z0 - c], [x1 + c, z0 - c], [x0 - c, z1 + c], [x1 + c, z1 + c]])
      if (Math.abs(p[0]) <= PLAYER_BOUNDS && Math.abs(p[1]) <= PLAYER_BOUNDS) nodes.push(p)
  const cost = nodes.map(() => Infinity), prev = [], done = []
  cost[0] = 0
  for (;;) {
    let u = -1
    for (let i = 0; i < nodes.length; i++) if (!done[i] && cost[i] < Infinity && (u < 0 || cost[i] < cost[u])) u = i
    if (u < 0) return null
    if (u === 1) break
    done[u] = true
    for (let v = 1; v < nodes.length; v++) {
      const d = cost[u] + Math.hypot(nodes[v][0] - nodes[u][0], nodes[v][1] - nodes[u][1])
      if (!done[v] && d < cost[v] && clear(...nodes[u], ...nodes[v], pad)) { cost[v] = d; prev[v] = u }
    }
  }
  const path = []
  for (let i = 1; i !== 0; i = prev[i]) path.unshift(nodes[i])
  return path
}
