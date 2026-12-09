import { useEffect, useRef, useState } from 'react'
import { useCameraStore, ZONE_NAMES } from '../store/cameraStore'
import { useCarouselStore } from '../store/carouselStore'
import { useCartStore } from '../store/cartStore'
import { useServiceStore } from '../store/serviceStore'
import { usePlayerStore } from '../store/playerStore'
import { ZONE_DEFAULTS } from '../scenes/roomConfig'
import { productTitle } from '../lib/format'

/* Keyboard + screen-reader support for the 3D store (8B).
   Arrow keys / Enter for the carousel and Esc for Back already live in the carousel and BackButton. */

export const SHORTCUTS = [
  ['1 – 4', 'Visit a zone (same order as the bottom bar)'],
  ['0', 'Back to the whole store'],
  ['← →', 'Move between products in a zone'],
  ['W A S D', 'Walk (Shift to run, arrows also work)'],
  ['E', 'Enter the nearest zone / open the focused product'],
  ['V', 'Switch top / third / first person view'],
  ['Enter', 'Open the focused product'],
  ['Esc', 'Go back, or close a panel'],
  ['C', 'Open the cart'],
  ['?', 'Show these shortcuts'],
]

export function useShortcuts(settings) {
  const ref = useRef(settings)
  ref.current = settings
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === '?') return window.dispatchEvent(new Event('technest:shortcuts'))
      const cam = useCameraStore.getState()
      if (cam.uiOpen) return // an open panel owns the keyboard
      if (e.key === '0') return cam.goStore()
      if (/^[1-4]$/.test(e.key)) {
        const vis = { ...ZONE_DEFAULTS.visible, ...(ref.current?.zones_visible || {}) }
        const zone = ZONE_NAMES.filter((z) => vis[z] !== false)[Number(e.key) - 1]
        if (!zone) return
        cam.goZone(zone)
        if (zone === 'services') useServiceStore.getState().openPanel()
        return
      }
      if (e.key === 'c' || e.key === 'C') useCartStore.getState().openDrawer()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

// Visually hidden live region: says where the camera is and which product is focused.
export function Announcer({ products = [], settings }) {
  const mode = useCameraStore((s) => s.mode)
  const arrived = useCameraStore((s) => s.arrived)
  const activeProduct = useCameraStore((s) => s.activeProduct)
  const focus = useCarouselStore((s) => s.focus)
  const viewMode = usePlayerStore((s) => s.viewMode)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const labels = { ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }
    let text = `Whole store view, ${{ top: 'top view', third: 'third person', first: 'first person' }[viewMode]}`
    if (mode === 'product') {
      const p = products.find((x) => x.id === activeProduct)
      text = p ? `Product details: ${productTitle(p)}` : 'Product details'
    } else if (mode !== 'store') {
      const p = products.find((x) => x.id === focus[mode])
      text = `${labels[mode] || mode} zone${arrived && p ? `. Focused: ${productTitle(p)}` : ''}`
    }
    const t = setTimeout(() => setMsg(text), 250)
    return () => clearTimeout(t)
  }, [mode, arrived, activeProduct, focus, products, settings, viewMode])

  return <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{msg}</div>
}

// First tab stop: jumps over the 3D canvas to the navigation bar.
export function SkipLink() {
  return (
    <a
      href="#showroom-nav"
      onClick={(e) => {
        e.preventDefault()
        document.querySelector('#showroom-nav button')?.focus()
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-pill focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink"
    >
      Skip to store navigation
    </a>
  )
}
