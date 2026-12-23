import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useUiStore } from '../../store/uiStore'

/* Quality tiers: 0 low | 1 medium | 2 high.
   - startTier(): first tier from cores, memory, GPU name and a ~10 ms GPU probe (run once, cached).
   - TierController: stable tiers with hysteresis + minimum time between changes + adaptive DPR.
   No allocations per frame (module-level numbers only). */

const DPR_MAX = [1, 1.25, 1.5] // per-tier resolution ceiling (desktop)
const DPR_MAX_PHONE = [0.85, 1, 1.25]
const DPR_MIN = 0.75

let cached = null
function gpuProbe() {
  // returns { software, ms } ; never throws
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return { software: true, ms: 999 }
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
    const software = /swiftshader|llvmpipe|software|basic render/i.test(name)
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o }
    const p = gl.createProgram()
    gl.attachShader(p, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'))
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, 'precision mediump float;void main(){float x=gl_FragCoord.x*.01;for(int i=0;i<80;i++){x=sin(x*1.7)+cos(x*.9);}gl_FragColor=vec4(x*.001,0.,0.,1.);}'))
    gl.linkProgram(p)
    gl.useProgram(p)
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const px = new Uint8Array(4)
    const t0 = performance.now()
    for (let i = 0; i < 12; i++) gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) // forces the GPU to finish
    const ms = performance.now() - t0
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return { software, ms }
  } catch {
    return { software: false, ms: 0 }
  }
}

export function startTier(lowPower) {
  if (cached !== null) return cached
  const nav = navigator
  let t = lowPower ? 1 : 2
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory || 4
  if (cores <= 4) t -= 1
  if (mem <= 2) t = 0
  else if (mem <= 4) t = Math.min(t, 1)
  const g = gpuProbe()
  if (g.software) t = 0
  else if (g.ms > 40) t = 0
  else if (g.ms > 15) t -= 1
  cached = Math.max(0, Math.min(lowPower ? 1 : 2, t))
  return cached
}

export const startDpr = (lowPower, tier) => (lowPower ? DPR_MAX_PHONE : DPR_MAX)[tier]

// Thresholds are in frame time (ms) averaged over a window.
const WINDOW = 0.5 // s per measurement
const SLOW_MS = 20 // laptop target is 60 fps: worse than 50 fps steps down
const SLOW_MS_PHONE = 24 // worse than ~42 fps
const FAST_MS = 17.5 // better than ~57 fps
const DOWN_AFTER = 4 // consecutive slow windows (2 s)
const UP_AFTER = 20 // consecutive fast windows (10 s)
const MIN_GAP = 6 // s between any two tier changes
const PENALTY = 30 // s before going up again after a drop

// Reveal gate: true after 24 smooth frames in a row (each under 50 ms). The first 8 frames (shader compiles) are skipped,
// a hitch restarts the count. No allocations per frame.
export function StableFrames({ onStable }) {
  const c = useRef({ n: 0, skip: 8, done: false })
  useFrame((_, delta) => {
    const s = c.current
    if (s.done) return
    if (s.skip > 0) { s.skip--; return }
    if (delta > 0.05) { s.n = 0; return }
    if (++s.n >= 24) { s.done = true; onStable() }
  })
  return null
}

// Shadow redraw for MOVING things: at most 10 a second, plus one after the last request so shadows end in place.
let shadowTimer = 0
let shadowAgain = false
export function requestShadow(gl) {
  if (shadowTimer) { shadowAgain = true; return }
  gl.shadowMap.needsUpdate = true
  shadowTimer = setTimeout(() => {
    shadowTimer = 0
    if (shadowAgain) { shadowAgain = false; requestShadow(gl) }
  }, 100)
}

export const tierState = { fps: 0, ms: 0, dpr: 1, since: 0 } // read by the dev overlay

export function TierController({ maxTier, lowPower }) {
  const setDpr = useThree((s) => s.setDpr)
  const ceilArr = lowPower ? DPR_MAX_PHONE : DPR_MAX
  const ref = useRef(null)
  if (ref.current === null) {
    ref.current = { acc: 0, n: 0, t: 0, slow: 0, fast: 0, lastChange: 0, noUpUntil: 0, dpr: ceilArr[useUiStore.getState().quality] }
  }
  const s = ref.current

  useEffect(() => {
    // tier changed (by us or from outside): reset the resolution to that tier's ceiling
    const apply = (q) => { s.dpr = ceilArr[q]; tierState.dpr = s.dpr; setDpr([0.5, s.dpr]) }
    apply(useUiStore.getState().quality)
    return useUiStore.subscribe((st, prev) => { if (st.quality !== prev.quality) apply(st.quality) })
  }, [ceilArr, setDpr, s])

  useFrame((_, delta) => {
    if (delta > 0.25 || tierState.capped) return // tab was hidden / long stall: ignore
    s.acc += delta
    s.n++
    s.t += delta
    if (s.t < WINDOW) return
    const ms = (s.acc / s.n) * 1000
    tierState.ms = ms
    tierState.fps = 1000 / ms
    s.acc = 0; s.n = 0; s.t = 0
    if (useUiStore.getState().qualityMode !== 'auto') { s.slow = 0; s.fast = 0; return } // pinned in Settings: no automatic tier or resolution changes
    const now = performance.now() / 1000
    const q = useUiStore.getState().quality
    const floor = q === 0 ? DPR_MIN : 1
    if (ms > (lowPower ? SLOW_MS_PHONE : SLOW_MS)) { s.slow++; s.fast = 0 } else if (ms < FAST_MS) { s.fast++; s.slow = 0 } else { s.slow = 0; s.fast = 0 }

    if (s.slow >= DOWN_AFTER && now - s.lastChange > MIN_GAP) {
      s.slow = 0
      // cheapest first: lower the resolution a step, then drop a tier
      if (s.dpr - 0.25 >= floor) { s.dpr -= 0.25; tierState.dpr = s.dpr; setDpr([0.5, s.dpr]); s.lastChange = now - MIN_GAP + 2 }
      else if (q > 0) { s.lastChange = now; s.noUpUntil = now + PENALTY; useUiStore.getState().setQuality(q - 1) }
    } else if (s.fast >= UP_AFTER && now - s.lastChange > MIN_GAP && now > s.noUpUntil) {
      s.fast = 0
      const ceil = ceilArr[q]
      if (s.dpr < ceil) { s.dpr = Math.min(ceil, s.dpr + 0.25); tierState.dpr = s.dpr; setDpr([0.5, s.dpr]); s.lastChange = now }
      else if (q < maxTier) { s.lastChange = now; useUiStore.getState().setQuality(q + 1) }
    }
  })
  return null
}
