import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../lib/motion'

// laptop, phone, headphones, watch, chip, bolt
const ICONS = [
  'M4 6h16v10H4zM2 19h20',
  'M8 2h8a1 1 0 011 1v18a1 1 0 01-1 1H8a1 1 0 01-1-1V3a1 1 0 011-1zM11 18h2',
  'M4 14v-2a8 8 0 0116 0v2M4 14h3v5H4zM17 14h3v5h-3z',
  'M8 6l1-4h6l1 4M8 18l1 4h6l1-4M7 6h10v12H7zM12 10v3l2 1',
  'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  'M13 2L4 14h7l-1 8 9-12h-7z',
]
const TIPS_TOUCH = [
  'Left thumb walks, drag on the right to look',
  'Push the stick to the edge to run',
  'Pinch to zoom, tap a product to open it',
  'Tap a zone in the bar to walk there',
  'Orders and bookings finish on WhatsApp',
]
const TIPS_DESKTOP = [
  'W A S D to walk, hold Shift to run',
  'Drag the mouse to look, scroll to zoom',
  'Press E in a zone, or keys 1 to 4 to visit',
  'Z / X or [ ] turn the view',
  'Orders and bookings finish on WhatsApp',
]
const isTouch = () => typeof window !== 'undefined' && ((window.matchMedia?.('(any-pointer: coarse)').matches ?? false) || (navigator.maxTouchPoints || 0) > 0)

// Branded loading screen. After a few seconds on a slow device it offers the Lite shop.
export default function LoadingScreen({ pct = 8, name = 'Sun Infotech', showLite = false, onLite, note = '' }) {
  const [TIPS] = useState(() => (isTouch() ? TIPS_TOUCH : TIPS_DESKTOP)) // control tips match the device
  const [tip, setTip] = useState(0)
  useEffect(() => {
    if (prefersReducedMotion()) return
    const t = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 2600)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="ls-bg relative grid h-full w-full place-items-center overflow-hidden px-6" role="status" aria-label="Loading the store">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span className="ls-blob ls-b1" />
        <span className="ls-blob ls-b2" />
        <span className="ls-blob ls-b3" />
        <span className="ls-grid" />
        {ICONS.map((d, i) => (
          <svg key={i} className="ls-float" style={{ left: `${8 + i * 15}%`, animationDelay: `${i * -2.1}s`, animationDuration: `${11 + (i % 3) * 3}s` }} viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
        ))}
      </div>
      <div className="relative w-full max-w-xs text-center">
        <span className="ls-logo mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 16l7-7 7 7" /></svg>
        </span>
        <p className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide">{name}</p>
        <p className="text-xs font-semibold tracking-[0.3em] text-wood-dark">VIRTUAL STORE</p>
        <div className="mx-auto mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-beige" role="progressbar" aria-label="Loading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
          <div className="h-full bg-brand transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 min-h-[1.25rem] text-sm text-ink/70" aria-hidden="true">{TIPS[tip]}</p>
        {note && <p className="mt-1 text-xs font-semibold text-ink/60" role="status">{note}</p>}
        {showLite && onLite && (
          <button type="button" onClick={onLite} className="mt-4 min-h-tap rounded-pill border border-ink/20 bg-white px-5 text-sm font-semibold active:bg-ink/5">
            Taking long? Use Lite mode
          </button>
        )}
      </div>
    </div>
  )
}
