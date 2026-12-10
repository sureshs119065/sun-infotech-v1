import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import { mat } from '../models/kit'
import BlobShadow from '../BlobShadow'
import { mergeRig } from '../perf/merge'
import { prefersReducedMotion } from '../../lib/motion'

/* Procedural low-poly human (about 1.75 m at scale 1). Origin: between the feet on the floor, facing +z.
   <Human skin hair shirt pants shoes scale pose motion walkSpeed />
   pose: 'idle' | 'browse' | 'look' | 'talk' | 'wave' (blend smoothly). Idle also has a friendly variation every few seconds (glance, weight shift, hand to chest). Walking is NOT a pose: pass `motion` = { speed (m/s), acc, turn }
   (any mutable object) and the walk / run cycle is driven by the real speed (0.7 m per step, longer stride when running, so
   no foot sliding). Body leans up to 3 degrees into turns and acceleration. Without `motion`, pose 'walk' plays a fixed walk. The forwarded ref is the root group
   (set position / rotation.y from outside). Merged into 1 skinned draw call + blob shadow, shared geometry + material cache. */

export const HUMAN_PRESETS = [
  { skin: '#E8B894', hair: '#2B1B12', shirt: '#2F6FED', pants: '#2A2E3A', shoes: '#F2F2F2' },
  { skin: '#C68A62', hair: '#111111', shirt: '#D94F4F', pants: '#3B3B3B', shoes: '#1A1A1A' },
  { skin: '#8D5A3B', hair: '#1C1410', shirt: '#E8C547', pants: '#2F4A6B', shoes: '#FFFFFF' },
  { skin: '#F1CDB0', hair: '#7A4B27', shirt: '#2E9E6B', pants: '#5A4636', shoes: '#222222' },
]

const geo = new Map()
const g = (key, make) => {
  let v = geo.get(key)
  if (!v) geo.set(key, (v = make()))
  return v
}
const capsule = (r, len) => g(`c|${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 4, 10))
const sphere = (r) => g(`s|${r}`, () => new THREE.SphereGeometry(r, 20, 14))
const cap = (r) => g(`h|${r}`, () => new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56))
const rb = (w, h, d) => g(`b|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d, 1, 1, 1))

const POSE_KEYS = ['browse', 'look', 'talk', 'wave']
const STEP = 0.7 // metres per step when walking (a little longer when running)
const MAX_LEAN = (3 * Math.PI) / 180
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const sstep = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t) }

const frustum = new THREE.Frustum()
const viewProj = new THREE.Matrix4()
const bounds = new THREE.Sphere()

const Human = forwardRef(function Human(
  { skin = '#E8B894', hair = '#2B1B12', shirt = '#2F6FED', pants = '#2A2E3A', shoes = '#F2F2F2', scale = 1, pose = 'idle', motion, walkSpeed = 1, ...group },
  ref
) {
  const root = useRef()
  useImperativeHandle(ref, () => root.current, [])
  useLayoutEffect(() => mergeRig(root.current), [skin, hair, shirt, pants, shoes])
  const spine = useRef()
  const body = useRef()
  const head = useRef()
  const armL = useRef()
  const armR = useRef()
  const elbL = useRef()
  const elbR = useRef()
  const legL = useRef()
  const legR = useRef()
  const kneeL = useRef()
  const kneeR = useRef()
  const w = useRef({ walk: 0, run: 0, lz: 0, lx: 0, browse: 0, look: 0, talk: 0, wave: 0, phase: 0, vt: 3 + Math.random() * 4, vk: 0, va: 0, vl: 0, vdir: 1, t: Math.random() * 10 })

  const mSkin = mat(skin, 0.6)
  const mHair = mat(hair, 0.8)
  const mShirt = mat(shirt, 0.75)
  const mPants = mat(pants, 0.8)
  const mShoe = mat(shoes, 0.5)
  const mEye = mat('#111111', 0.3)

  useFrame(({ camera }, delta) => {
    const s = w.current
    // skip off-screen characters; update far ones at 30 Hz
    bounds.center.setFromMatrixPosition(root.current.matrixWorld).y += 0.9
    bounds.radius = 1.3
    frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (!frustum.intersectsSphere(bounds)) return
    s.acc = (s.acc || 0) + delta
    if (s.acc < 1 / 31 && camera.position.distanceToSquared(bounds.center) > 36) return
    const dt = Math.min(s.acc, 0.05)
    s.acc = 0
    const calm = prefersReducedMotion()
    // walk weight: 0 at 0.15 m/s -> 1 at 1.2 m/s; run blend: 0 at 2.4 m/s -> 1 at 3.4 m/s
    const spd = motion ? motion.speed : pose === 'walk' ? 1.1 * walkSpeed : 0
    easing.damp(s, 'walk', motion ? sstep((spd - 0.15) / 1.05) : pose === 'walk' ? 1 : 0, 0.08, dt)
    easing.damp(s, 'run', sstep((spd - 2.4) / 1.0), 0.15, dt)
    POSE_KEYS.forEach((k) => easing.damp(s, k, pose === k ? 1 : 0, 0.22, dt))
    s.t += dt
    const run = s.run
    s.phase += (dt * spd * Math.PI) / (STEP + 0.35 * run) // one step = half a cycle, so the feet follow the ground
    const sw = Math.sin(s.phase)
    const q = 1 - s.walk // pose actions fade out while walking
    const bw = s.browse * q
    const lk = s.look * q
    const tk = s.talk * q
    const wv = s.wave * q
    const idle = 1 - Math.max(s.walk, bw, tk, wv)

    // friendly idle variation: every 4-9 s one short gesture (0 glance, 1 weight shift, 2 hand to chest), only when truly idle
    s.vt -= dt
    if (s.vt <= 0) {
      s.vt = 4 + Math.random() * 5
      s.vk = Math.floor(Math.random() * 3)
      s.vdir = Math.random() > 0.5 ? 1 : -1
      s.vl = 2.2 // gesture length (s)
    }
    s.vl = Math.max(0, s.vl - dt)
    easing.damp(s, 'va', !calm && idle > 0.9 && s.vl > 0 ? 1 : 0, 0.3, dt)
    const va = s.va * idle
    const amp = calm ? 0.6 : 1

    // walk cycle: opposite legs / arms, knees bend only on the way forward; longer stride and bigger swing when running
    legL.current.rotation.x = sw * 0.62 * (1 + 0.45 * run) * amp * s.walk
    legR.current.rotation.x = -sw * 0.62 * (1 + 0.45 * run) * amp * s.walk
    kneeL.current.rotation.x = Math.max(0, -Math.cos(s.phase)) * 0.85 * (1 + 0.3 * run) * amp * s.walk
    kneeR.current.rotation.x = Math.max(0, Math.cos(s.phase)) * 0.85 * (1 + 0.3 * run) * amp * s.walk

    // body: bob + sway while walking, lean up to 3 degrees into turns and acceleration (off with reduce motion)
    const lz = motion && !calm ? clamp(-motion.turn * 0.03, -MAX_LEAN, MAX_LEAN) : 0
    const lx = motion && !calm ? clamp(motion.acc * 0.012, -MAX_LEAN, MAX_LEAN) : 0
    easing.damp(s, 'lz', lz, 0.15, dt)
    easing.damp(s, 'lx', lx, 0.15, dt)
    body.current.position.y = calm ? 0 : Math.abs(Math.sin(s.phase)) * 0.028 * (1 + 0.5 * run) * s.walk
    body.current.rotation.z = (calm ? 0 : sw * 0.025 * s.walk) + s.lz + (s.vk === 1 ? s.vdir * 0.035 * va : 0)
    body.current.rotation.x = s.lx

    // arms: walk swing, browse reach (right arm toward the shelf), idle sway
    const sway = Math.sin(s.t * 1.1) * 0.03 * idle
    armL.current.rotation.x = sw * 0.5 * (1 + 0.6 * run) * amp * s.walk + sway - tk * (0.18 + 0.14 * Math.sin(s.t * 1.9))
    armR.current.rotation.x = -sw * 0.5 * (1 + 0.6 * run) * amp * s.walk - 1.15 * bw - sway - tk * (0.55 + 0.22 * Math.sin(s.t * 2.6)) - 2.25 * wv
    armR.current.rotation.z = 0.28 * wv
    elbR.current.rotation.z = Math.sin(s.t * 9) * 0.5 * wv
    armL.current.rotation.x += (s.vk === 2 ? -0.55 * va : 0)
    elbL.current.rotation.x = -0.15 - 0.35 * Math.max(0, sw) * s.walk - 0.5 * run * s.walk - (s.vk === 2 ? 0.9 * va : 0)
    elbR.current.rotation.x = -0.15 - 0.35 * Math.max(0, -sw) * s.walk - 0.5 * run * s.walk - 0.6 * bw - tk * (0.8 + 0.2 * Math.sin(s.t * 3.1)) - 0.45 * wv

    // spine: breathing (smoothly back after a stop), lean toward the shelf while browsing, slight forward lean when running
    const breathe = Math.sin(s.t * 1.7) * 0.012
    spine.current.scale.set(1 + breathe, 1 + breathe * 0.6, 1 + breathe)
    spine.current.rotation.x = 0.17 * bw + 0.04 * s.walk + (calm ? 0.03 : 0.14) * run
    if (!calm) body.current.rotation.y = Math.sin(s.t * 0.4) * 0.04 * idle

    // head: look around, glance down when browsing
    head.current.rotation.y = Math.sin(s.t * 0.55) * 0.75 * lk + Math.sin(s.t * 0.3) * 0.08 * idle + Math.sin(s.t * 0.9) * 0.2 * tk + (s.vk === 0 ? s.vdir * 0.55 * va : 0) + 0.15 * wv * Math.sin(s.t * 3)
    head.current.rotation.x = (s.vk === 0 ? -0.05 * va : 0) + 0.22 * bw + Math.sin(s.t * 0.8) * 0.04 * lk + Math.sin(s.t * 2.2) * 0.06 * tk
  })

  return (
    <group ref={root} scale={scale} dispose={null} {...group}>
      <group name="blob">
        <BlobShadow />
      </group>
      <group ref={body}>
        {/* legs: pivot at the hip */}
        {[
          [-0.09, legL, kneeL],
          [0.09, legR, kneeR],
        ].map(([x, leg, knee]) => (
          <group key={x} ref={leg} position={[x, 0.93, 0]}>
            <mesh geometry={capsule(0.062, 0.3)} material={mPants} position={[0, -0.24, 0]} castShadow />
            <group ref={knee} position={[0, -0.47, 0]}>
              <mesh geometry={capsule(0.052, 0.3)} material={mPants} position={[0, -0.22, 0]} castShadow />
              <mesh geometry={rb(0.095, 0.06, 0.2)} material={mShoe} position={[0, -0.43, 0.04]} castShadow />
            </group>
          </group>
        ))}

        {/* hips + spine */}
        <mesh geometry={rb(0.3, 0.15, 0.18)} material={mPants} position={[0, 0.97, 0]} castShadow />
        <group ref={spine} position={[0, 1.0, 0]}>
          <mesh geometry={capsule(0.17, 0.26)} material={mShirt} position={[0, 0.3, 0]} scale={[1.1, 1.02, 0.6]} castShadow />

          {/* arms: pivot at the shoulder */}
          {[
            [-0.225, armL, elbL],
            [0.225, armR, elbR],
          ].map(([x, arm, elb]) => (
            <group key={x} ref={arm} position={[x * 1.06, 0.52, 0]}>
              <mesh geometry={capsule(0.046, 0.22)} material={mShirt} position={[0, -0.16, 0]} castShadow />
              <group ref={elb} position={[0, -0.33, 0]}>
                <mesh geometry={capsule(0.042, 0.22)} material={mSkin} position={[0, -0.15, 0]} castShadow />
                <mesh geometry={sphere(0.045)} material={mSkin} position={[0, -0.33, 0]} castShadow />
              </group>
            </group>
          ))}

          {/* neck + head */}
          <mesh geometry={capsule(0.045, 0.06)} material={mSkin} position={[0, 0.62, 0]} />
          <group ref={head} position={[0, 0.76, 0]}>
            <mesh geometry={sphere(0.1)} material={mSkin} position={[0, 0.02, 0]} scale={[0.9, 1.1, 0.98]} castShadow />
            <mesh geometry={cap(0.108)} material={mHair} position={[0, 0.045, -0.012]} rotation={[-0.3, 0, 0]} scale={[0.98, 1.12, 1.08]} castShadow />
            <mesh geometry={sphere(0.011)} material={mEye} position={[-0.036, 0.03, 0.093]} />
            <mesh geometry={sphere(0.011)} material={mEye} position={[0.036, 0.03, 0.093]} />
          </group>
        </group>
      </group>
    </group>
  )
})

export default Human
