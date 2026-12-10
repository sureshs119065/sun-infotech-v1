import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useUiStore } from '../../store/uiStore'
import { tierState } from './quality'

// DEV ONLY (rendered behind import.meta.env.DEV, so it is dropped from production builds).
const data = { calls: 0, tris: 0, geos: 0, tex: 0, fps: 0, ms: 0 }

// Inside <Canvas>: reads renderer.info of the previous frame, then resets it (autoReset is off,
// so multi-pass frames with the composer are counted in full).
export function PerfProbe() {
  const acc = useRef({ t: 0, n: 0 })
  useFrame(({ gl }, dt) => {
    const info = gl.info
    info.autoReset = false
    data.calls = info.render.calls
    data.tris = info.render.triangles
    data.geos = info.memory.geometries
    data.tex = info.memory.textures
    info.reset()
    const a = acc.current
    a.t += dt; a.n++
    if (a.t >= 0.5) { data.ms = (a.t / a.n) * 1000; data.fps = a.n / a.t; a.t = 0; a.n = 0 }
  })
  return null
}

// Plain DOM overlay (outside <Canvas>), text updated twice a second, no React state.
export function PerfOverlay() {
  const el = useRef(null)
  useEffect(() => {
    const id = setInterval(() => {
      if (!el.current) return
      const m = performance.memory
      const heap = m ? `${(m.usedJSHeapSize / 1048576).toFixed(0)} MB` : 'n/a'
      el.current.textContent =
        `fps ${data.fps.toFixed(0)}  frame ${data.ms.toFixed(1)} ms\n` +
        `calls ${data.calls}  tris ${(data.tris / 1000).toFixed(1)}k\n` +
        `geo ${data.geos}  tex ${data.tex}  heap ${heap}\n` +
        `tier ${useUiStore.getState().quality}  dpr ${tierState.dpr.toFixed(2)}`
    }, 500)
    return () => clearInterval(id)
  }, [])
  return (
    <pre
      ref={el}
      aria-hidden="true"
      className="pointer-events-none fixed bottom-2 left-2 z-[60] m-0 whitespace-pre rounded bg-black/70 px-2 py-1 font-mono text-[10px] leading-tight text-green-300"
    />
  )
}
