import { useEffect, useRef } from 'react'
import { usePlayerStore } from '../store/playerStore'
import { useCameraStore } from '../store/cameraStore'
import { ROOM, ZONE_DEFAULTS, ZONE_ACCENT, COLLIDERS } from '../scenes/roomConfig'

/* Lightweight 2D minimap (one small SVG, no WebGL). Only the player marker moves: updated imperatively at ~12 fps
   from the player store, so React never re-renders. Shown in the store view only; decorative (aria-hidden), the
   Navbar and keys 1-4 remain the accessible way to move. North (laptops wall) is up. */
const S = 112
const PAD = 8
const sc = (S - PAD * 2) / ROOM.width
const X = (x) => PAD + (x + ROOM.width / 2) * sc
const Z = (z) => PAD + (z + ROOM.depth / 2) * sc
const ZONES = ['laptops', 'mobiles', 'accessories', 'services']

export default function Minimap({ settings }) {
  const root = useRef(null)
  const dot = useRef(null)
  const visible = { ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }

  useEffect(() => {
    let raf = 0
    let last = 0
    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 80) return
      last = t
      const ps = usePlayerStore.getState()
      const show = useCameraStore.getState().mode === 'store' && ps.intro === 'done'
      if (root.current) root.current.style.opacity = show ? '1' : '0'
      if (show && dot.current) {
        const m = ps.motion
        dot.current.setAttribute('transform', `translate(${X(m.x).toFixed(1)} ${Z(m.z).toFixed(1)}) rotate(${((-m.face * 180) / Math.PI).toFixed(0)})`)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div
      ref={root}
      aria-hidden="true"
      className="pointer-events-none fixed z-20 rounded-2xl bg-white/70 shadow-glass backdrop-blur-md transition-opacity duration-200"
      style={{ opacity: 0, top: 'calc(max(env(safe-area-inset-top), 0.5rem) + 3.4rem)', left: 'max(env(safe-area-inset-left), 0.75rem)', width: S, height: S }}
    >
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`}>
        <rect x={PAD} y={PAD} width={ROOM.width * sc} height={ROOM.depth * sc} rx="3" fill="#F5F3EF" stroke="#111" strokeOpacity="0.5" strokeWidth="1.5" />
        {ZONES.map((z, i) => {
          if (visible[z] === false) return null
          const [x0, z0, x1, z1] = COLLIDERS[i]
          return <rect key={z} x={X(x0)} y={Z(z0)} width={(x1 - x0) * sc} height={(z1 - z0) * sc} rx="2" fill={ZONE_ACCENT[z]} />
        })}
        {/* guide cross */}
        <path d={`M${X(0)} ${Z(4.4)}V${Z(-4.6)}M${X(-5.4)} ${Z(-2.2)}H${X(5.4)}`} stroke="#16A34A" strokeWidth="2" strokeDasharray="3 3" fill="none" />
        <g ref={dot} transform={`translate(${X(0)} ${Z(1.8)})`}>
          <circle r="6.5" fill="#fff" stroke="#111" strokeWidth="1.5" />
          <path d="M0 -5L3.6 3L0 1.2L-3.6 3Z" fill="#111" />
        </g>
        <text x={S / 2} y="7" textAnchor="middle" fontSize="7" fontWeight="800" fill="#111">N</text>
      </svg>
    </div>
  )
}
