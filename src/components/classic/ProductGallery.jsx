import { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion'
import Icon, { categoryIcon } from './icons'

/* Swipe gallery (snap scroll) with dots and an "n/total" counter. Tap a photo for the fullscreen viewer
   (prev / next, tap or button to zoom, Esc to close). Arrow keys work on the focused gallery. */

export function Lightbox({ list, start, name, onClose }) {
  const [i, setI] = useState(start)
  const [zoom, setZoom] = useState(false)
  const box = useRef(null)
  const scroller = useRef(null)
  const n = list.length
  const step = useCallback((d) => { setZoom(false); setI((v) => (v + d + n) % n) }, [n])

  useEffect(() => {
    const prev = document.activeElement
    box.current?.querySelector('[data-close]')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      else if (e.key === 'ArrowRight' && n > 1) step(1)
      else if (e.key === 'ArrowLeft' && n > 1) step(-1)
      else if (e.key === 'Tab') {
        const els = [...box.current.querySelectorAll('button:not([disabled])')]
        if (!els.length) return
        const first = els[0]
        const last = els[els.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [n, onClose, step])

  useEffect(() => {
    const el = scroller.current
    if (zoom && el) { el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; el.scrollTop = (el.scrollHeight - el.clientHeight) / 2 }
  }, [zoom])

  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-white text-ink shadow-soft active:bg-shop-bg'
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={`${name}, photo viewer`} className="fixed inset-0 z-[75] flex flex-col bg-ink">
      <div className="flex items-center justify-between px-3 text-white" style={{ paddingTop: 'max(env(safe-area-inset-top), 0.5rem)' }}>
        <p className="text-sm font-semibold tabular-nums" aria-live="polite">{i + 1} / {n}</p>
        <button type="button" data-close onClick={onClose} aria-label="Close photo viewer" className={btn}><Icon name="close" size={20} /></button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
        <div className={zoom ? 'w-[250%]' : 'grid h-full w-full place-items-center'}>
          <img
            src={list[i]}
            alt={`${name}, photo ${i + 1} of ${n}`}
            onClick={() => setZoom((z) => !z)}
            className={`${zoom ? 'h-auto w-full cursor-zoom-out' : 'max-h-full max-w-full cursor-zoom-in object-contain'}`}
          />
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 px-3 pt-2" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}>
        {n > 1 && <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={btn}><Icon name="back" size={20} /></button>}
        <button type="button" onClick={() => setZoom((z) => !z)} aria-pressed={zoom} className="flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-ink active:bg-shop-bg">
          <Icon name={zoom ? 'minus' : 'zoom'} size={18} /> {zoom ? 'Zoom out' : 'Zoom in'}
        </button>
        {n > 1 && <button type="button" onClick={() => step(1)} aria-label="Next photo" className={btn}><Icon name="chevron" size={20} /></button>}
      </div>
    </div>
  )
}

export default function ProductGallery({ images = [], name, category }) {
  const list = images.filter(Boolean)
  const n = list.length
  const [idx, setIdx] = useState(0)
  const [viewer, setViewer] = useState(null)
  const scroller = useRef(null)
  const raf = useRef(0)
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const onScroll = () => {
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      const el = scroller.current
      if (el?.clientWidth) setIdx(Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))))
    })
  }
  const go = (k) => {
    const el = scroller.current
    if (!el || k < 0 || k >= n) return
    el.scrollTo({ left: k * el.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1) }
  }

  if (!n) {
    return (
      <div className="grid aspect-square w-full place-items-center bg-white text-ink/30" role="img" aria-label={`${name}, no photo yet`}>
        <Icon name={categoryIcon(category)} size={96} sw={1.2} />
      </div>
    )
  }

  return (
    <div className="relative bg-white">
      <div
        ref={scroller}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${name} photos`}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        style={{ overscrollBehaviorX: 'contain' }}
      >
        {list.map((src, k) => (
          <button key={src} type="button" onClick={() => setViewer(k)} aria-label={`Open photo ${k + 1} of ${n} full screen`} className="block aspect-square w-full shrink-0 snap-center p-4">
            <img
              src={src}
              alt={`${name}, photo ${k + 1} of ${n}`}
              width="800"
              height="800"
              loading={k === 0 ? 'eager' : 'lazy'}
              fetchPriority={k === 0 ? 'high' : undefined}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </button>
        ))}
      </div>
      {n > 1 && (
        <>
          <p className="absolute bottom-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-bold tabular-nums text-white" aria-hidden="true">{idx + 1}/{n}</p>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden="true">
            {list.map((s, k) => <span key={s} className={`h-1.5 rounded-full transition-all ${k === idx ? 'w-4 bg-ink' : 'w-1.5 bg-ink/25'}`} />)}
          </div>
        </>
      )}
      {viewer !== null && <Lightbox list={list} start={viewer} name={name} onClose={() => setViewer(null)} />}
    </div>
  )
}
