import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion'
import ProductCard from './ProductCard'
import Icon from './icons'

/* Horizontal scroll row (Top deals, Featured, New arrivals, Similar). Phones swipe; md and up show 4 / 5 / 6 cards
   with left / right arrow buttons. Left / Right keys scroll while a card has focus. */
export default function ProductRow({ title, items, onOpen, onSeeAll, priority = false, inset = true }) {
  const id = useId()
  const ref = useRef(null)
  const [edge, setEdge] = useState({ l: false, r: false })

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const l = el.scrollLeft > 4
    const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setEdge((e) => (e.l === l && e.r === r ? e : { l, r }))
  }, [])

  useEffect(() => {
    measure()
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure, items.length])

  const by = (dir) => {
    const el = ref.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  const onKeyDown = (e) => {
    if (e.target.tagName === 'INPUT') return
    if (e.key === 'ArrowRight') { e.preventDefault(); by(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); by(-1) }
  }

  if (!items.length) return null
  const arrow = 'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-shop-line bg-white text-ink shadow-soft hover:bg-shop-bg md:grid'
  return (
    <section aria-labelledby={id} className={`mt-2 bg-white py-3 md:mt-3 md:rounded-xl ${inset ? 'md:mx-6' : ''}`}>
      <div className="flex items-center justify-between px-3 md:px-4">
        <h2 id={id} className="font-display text-2xl font-extrabold uppercase leading-none">{title}</h2>
        {onSeeAll && <button type="button" onClick={onSeeAll} className="min-h-tap px-1 text-sm font-semibold text-brand-dark hover:underline">See all<span className="sr-only"> {title}</span></button>}
      </div>
      <div className="relative">
        <ul
          ref={ref}
          onScroll={measure}
          onKeyDown={onKeyDown}
          className="no-scrollbar mt-1 flex snap-x scroll-px-3 gap-2 overflow-x-auto px-3 pb-1 md:scroll-px-4 md:px-4"
        >
          {items.map((p, i) => (
            <ProductCard
              key={p.id}
              p={p}
              onOpen={onOpen}
              priority={priority && i < 2}
              className="w-[44%] shrink-0 snap-start xs:w-[42%] md:w-[calc((100%_-_24px)/4)] lg:w-[calc((100%_-_32px)/5)] xl:w-[calc((100%_-_40px)/6)]"
            />
          ))}
        </ul>
        {edge.l && <button type="button" onClick={() => by(-1)} aria-label={`Previous ${title}`} className={`${arrow} left-1`}><Icon name="back" size={20} /></button>}
        {edge.r && <button type="button" onClick={() => by(1)} aria-label={`Next ${title}`} className={`${arrow} right-1`}><Icon name="chevron" size={20} /></button>}
      </div>
    </section>
  )
}
