import { useRef, useState } from 'react'
import { Lightbox } from './ProductGallery'
import Icon, { categoryIcon } from './icons'

/* Desktop gallery (lg+): vertical thumbnails on the left, big image with hover zoom on the right.
   Click or Enter on the big image opens the fullscreen viewer. Up / Down arrows move between thumbnails. */
export default function GalleryDesktop({ images = [], name, category }) {
  const list = images.filter(Boolean)
  const n = list.length
  const [i, setI] = useState(0)
  const [viewer, setViewer] = useState(null)
  const [zoom, setZoom] = useState(null) // { x, y } in % while the pointer is over the image
  const thumbs = useRef(null)

  if (!n) {
    return (
      <div className="grid aspect-square w-full place-items-center rounded-xl border border-shop-line bg-white text-ink/30" role="img" aria-label={`${name}, no photo yet`}>
        <Icon name={categoryIcon(category)} size={120} sw={1.1} />
      </div>
    )
  }

  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }
  const onThumbKey = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const k = (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
    setI(k)
    requestAnimationFrame(() => thumbs.current?.querySelectorAll('button')[k]?.focus())
  }

  return (
    <div className="flex gap-3">
      {n > 1 && (
        <ul ref={thumbs} onKeyDown={onThumbKey} aria-label={`${name} photos`} className="no-scrollbar flex max-h-[560px] w-16 shrink-0 flex-col gap-2 overflow-y-auto">
          {list.map((src, k) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setI(k)}
                aria-label={`Show photo ${k + 1} of ${n}`}
                aria-current={k === i ? 'true' : undefined}
                className={`block h-16 w-16 overflow-hidden rounded-lg border-2 bg-white p-1 hover:border-ink/40 ${k === i ? 'border-brand-dark' : 'border-shop-line'}`}
              >
                <img src={src} alt="" width="64" height="64" loading="lazy" decoding="async" className="h-full w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setViewer(i)}
          onMouseMove={move}
          onMouseLeave={() => setZoom(null)}
          aria-label={`Open photo ${i + 1} of ${n} full screen`}
          className="block aspect-square w-full cursor-zoom-in overflow-hidden rounded-xl border border-shop-line bg-white"
        >
          <img
            src={list[i]}
            alt={`${name}, photo ${i + 1} of ${n}`}
            width="800"
            height="800"
            fetchPriority="high"
            decoding="async"
            draggable="false"
            className="h-full w-full object-contain p-4"
            style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        </button>
        <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-bold text-white" aria-hidden="true">Hover to zoom · click for full screen</p>
        {n > 1 && <p className="sr-only" aria-live="polite">Photo {i + 1} of {n}</p>}
      </div>
      {viewer !== null && <Lightbox list={list} start={viewer} name={name} onClose={() => setViewer(null)} />}
    </div>
  )
}
