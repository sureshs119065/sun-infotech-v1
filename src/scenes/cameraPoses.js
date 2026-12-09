import * as THREE from 'three'
import { ROOM, ZONES } from './roomConfig'

export const FOV = { desktop: 50, mobile: 72 }
// Adaptive FOV (8A): narrow portrait phones (360 px) get the widest view so the room still fits,
// 430 px phones a little less, portrait tablets a bit wider than desktop, landscape / desktop 50.
export function fovFor(width, height) {
  if (!width || !height) return FOV.desktop
  const portrait = height > width
  if (!portrait && height < 500) return FOV.desktop + 6 // phone on its side (844x390 etc.): widen slightly
  if (width < 768) {
    if (!portrait) return FOV.desktop + 6 // landscape phone: short screen, widen slightly
    const t = Math.min(1, Math.max(0, (width - 360) / 70)) // 360 -> 0, 430+ -> 1
    return Math.round(76 - t * 6) // 76 at 360, 70 at 430
  }
  return portrait ? 58 : FOV.desktop
}
export const PORTRAIT_SCALE = 0.72 // zone distance multiplier on portrait phones

// Free-orbit start pose (the same view as the step 2 preview)
export const STORE_POSE = {
  desktop: { pos: [0, 1.7, 5.6], target: [0, 1.4, -1] },
  mobile: { pos: [0, 2.0, 6.4], target: [0, 1.4, -1] },
}

/* Writes the camera pose that faces a zone straight on into outPos / outTarget.
   Zone local +z points into the room, so the facing direction is (sin r, 0, cos r).
   focus (optional [x,y,z] world) gives a close-up for the product mode. */
export function zonePose(zone, portrait, focus, close, outPos, outTarget) {
  const z = ZONES[zone]
  const r = z.rotationY
  const nx = Math.sin(r)
  const nz = Math.cos(r)
  if (focus) {
    const d = portrait ? 2.1 : 1.5
    outTarget.set(focus[0], focus[1], focus[2])
    outPos.set(focus[0] + nx * d, focus[1] + 0.15, focus[2] + nz * d)
    return
  }
  const scale = (portrait ? PORTRAIT_SCALE : 1) * (close ? 0.75 : 1)
  const ty = z.lookAt[1] - (portrait ? 0.22 : 0) // sit the subject above the bottom navbar
  outTarget.set(z.lookAt[0], ty, z.lookAt[2])
  outPos.set(z.lookAt[0] + nx * z.distance * scale, z.lookAt[1] + (portrait ? 0.45 : 0.35), z.lookAt[2] + nz * z.distance * scale)
}

// World-space "right" of a zone (used for the parallax offset)
export const zoneRight = (zone, out) => {
  const r = ZONES[zone].rotationY
  return out.set(Math.cos(r), 0, -Math.sin(r))
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// Keeps the free camera inside the room and the pan target near the middle
export function clampToRoom(camera, target) {
  const B = ROOM.width / 2 - 0.55
  camera.position.x = clamp(camera.position.x, -B, B)
  camera.position.z = clamp(camera.position.z, -B, B)
  camera.position.y = clamp(camera.position.y, 0.7, ROOM.height - 0.5)
  target.x = clamp(target.x, -5, 5)
  target.z = clamp(target.z, -5, 5)
  target.y = clamp(target.y, 0.6, 2.4)
}

// 'store' = free orbit limits, 'free' = limits lifted while the rig drives the camera
export function applyLimits(c, kind, mobile) {
  if (kind === 'store') {
    c.enablePan = true
    c.minDistance = 1.5
    c.maxDistance = mobile ? 8 : 7.5
    c.minPolarAngle = 0.9
    c.maxPolarAngle = 1.62
  } else {
    c.enablePan = false
    c.minDistance = 0.3
    c.maxDistance = 30
    c.minPolarAngle = 0
    c.maxPolarAngle = Math.PI
  }
}

// Aerial overview of the whole store (intro + Top view). North (-z) is up the screen.
export function topPose(portrait, outPos, outTarget) {
  outTarget.set(0, 0, -0.8)
  outPos.set(0, portrait ? 19 : 14.5, portrait ? 7.5 : 5.8)
}
