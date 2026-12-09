import { useEffect, useRef, useState } from 'react'
import { OfferArt } from '../OfferPanel'
import { useOfferStore } from '../../store/offerStore'
import { useUiStore } from '../../store/uiStore'
import { systemPrefersReducedMotion } from '../../lib/motion'
import Icon from './icons'

const GAP = 8

/* Swipeable offer banners (snap scroll + dots). Autoplay stops on touch, hover, focus, hidden tab and
   when "Reduce motion" is on. md and up: carousel takes 2/3 of the width, two tiles sit beside it
   (more offers when the owner has them, otherwise Top deals + WhatsApp). Left / Right arrow keys and buttons work. */
export default function HeroCarousel({ offers, settings, onChat, onServices, showServices, onDeals }) {
  const hasTiles = offers.length > 3
  const slides = (hasTiles ? offers.slice(0, 3) : offers).slice(0, 6)
  const tiles = hasTiles ? offers.slice(3, 5) : []
  const n = slides.length
  const openList = useOfferStore((s) => s.openList)
  const reduce = useUiStore((s) => s.motion === 'reduce') || systemPrefersReducedMotion()
  const ref = useRef(null)
  const cur = useRef(0)
  const stop = useRef(false)
  const [idx, setIdx] = useState(0)

  const step = () => {
    const li = ref.current?.firstElementChild
    return li ? li.getBoundingClientRect().width + GAP : 0
  }
  const goTo = (i) => ref.current?.scrollTo({ left: i * step(), behavior: reduce ? 'auto' : 'smooth' })
  const onScroll = () => {
    const el = ref.current
    const s = step()
    if (!el || !s) return
    const i = Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / s)))
    cur.current = i
    setIdx(i)
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); stop.current = true; goTo(Math.min(n - 1, cur.current + 1)) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stop.current = true; goTo(Math.max(0, cur.current - 1)) }
  }

  useEffect(() => {
    if (n < 2 || reduce) return undefined
    const t = setInterval(() => {
      if (stop.current || document.hidden) return
      goTo((cur.current + 1) % n)
    }, 5000)
    return () => clearInterval(t)
  }, [n, reduce]) // eslint-disable-line react-hooks/exhaustive-deps

  const arrow = 'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-shop-line bg-white text-ink shadow-soft hover:bg-shop-bg md:grid'
  const tileBase = 'relative block h-full min-h-[120px] w-full overflow-hidden rounded-xl text-left hover:shadow-soft'

  return (
    <section aria-roledescription="carousel" aria-label="Offers" className="bg-white pb-3 pt-2 md:bg-transparent md:px-6 md:pb-0 md:pt-4">
      <div className={n > 0 ? 'md:grid md:grid-cols-3 md:gap-3' : ''}>
        <div className="min-w-0 md:col-span-2">
          {n > 0 ? (
            <div className="relative" onMouseEnter={() => { stop.current = true }} onMouseLeave={() => { stop.current = false }} onFocus={() => { stop.current = true }}>
              <ul
                ref={ref}
                onScroll={onScroll}
                onKeyDown={onKeyDown}
                onTouchStart={() => { stop.current = true }}
                className="no-scrollbar flex snap-x snap-mandatory scroll-px-3 gap-2 overflow-x-auto px-3 md:scroll-px-0 md:px-0"
              >
                {slides.map((o, i) => (
                  <li key={o.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${n}`} className="w-[88%] shrink-0 snap-start md:w-full">
                    <button type="button" onClick={() => openList(o.id)} aria-label={`${o.title}${o.badge ? `, ${o.badge}` : ''}. Open offer`} className="relative block w-full overflow-hidden rounded-xl text-left active:opacity-90 md:hover:shadow-soft">
                      <OfferArt offer={o} eager={i === 0} className="aspect-[16/9] w-full md:aspect-[5/2] lg:aspect-[3/1]" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 to-transparent px-3 pb-2.5 pt-8 text-white md:px-5 md:pb-4 md:pt-12">
                        <span className="block truncate text-sm font-bold md:text-xl">{o.title}</span>
                        {o.badge && <span className="block truncate text-xs font-semibold text-white/90 md:text-sm">{o.badge}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {n > 1 && (
                <>
                  <button type="button" onClick={() => { stop.current = true; goTo(Math.max(0, idx - 1)) }} disabled={idx === 0} aria-label="Previous offer" className={`${arrow} left-3 disabled:opacity-0`}><Icon name="back" size={20} /></button>
                  <button type="button" onClick={() => { stop.current = true; goTo(Math.min(n - 1, idx + 1)) }} disabled={idx === n - 1} aria-label="Next offer" className={`${arrow} right-3 disabled:opacity-0`}><Icon name="chevron" size={20} /></button>
                  <div className="mt-1 flex justify-center md:absolute md:inset-x-0 md:bottom-1 md:mt-0" role="group" aria-label="Choose offer">
                    {slides.map((o, i) => (
                      <button key={o.id} type="button" onClick={() => { stop.current = true; goTo(i) }} aria-label={`Go to offer ${i + 1}`} aria-current={i === idx ? 'true' : undefined} className="grid h-6 w-6 place-items-center">
                        <span className={`block h-2 rounded-full transition-all ${i === idx ? 'w-5 bg-ink md:bg-white' : 'w-2 bg-ink/30 md:bg-white/60'}`} />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="mx-3 rounded-xl bg-ink p-5 text-white md:mx-0 md:flex md:h-full md:min-h-[200px] md:flex-col md:justify-center md:p-10">
              <p className="font-display text-3xl font-extrabold leading-none md:text-5xl">{settings?.hero_title || 'Computers, Phones & Repairs'}</p>
              {settings?.hero_subtitle && <p className="mt-2 text-sm text-white/80 md:text-base">{settings.hero_subtitle}</p>}
            </div>
          )}
        </div>

        <div className="hidden min-w-0 grid-rows-2 gap-3 md:grid" aria-label="More offers" role="group">
          {tiles.map((o) => (
            <button key={o.id} type="button" onClick={() => openList(o.id)} aria-label={`${o.title}${o.badge ? `, ${o.badge}` : ''}. Open offer`} className={tileBase}>
              <OfferArt offer={o} className="h-full w-full" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/75 to-transparent px-4 pb-3 pt-8 text-white">
                <span className="block truncate text-base font-bold">{o.title}</span>
                {o.badge && <span className="block truncate text-xs font-semibold text-white/90">{o.badge}</span>}
              </span>
            </button>
          ))}
          {!tiles.length && (
            <>
              <button type="button" onClick={onDeals} className="flex flex-col justify-end rounded-xl bg-brand-dark p-5 text-left text-white hover:bg-brand-dark/90">
                <span className="font-display text-3xl font-extrabold uppercase leading-none">Top deals</span>
                <span className="mt-1 text-sm font-semibold text-white/90">Products with 10% off or more</span>
              </button>
              <button type="button" onClick={onChat} className="flex flex-col justify-end rounded-xl bg-ink p-5 text-left text-white hover:bg-ink/90">
                <span className="font-display text-3xl font-extrabold uppercase leading-none">Ask us</span>
                <span className="mt-1 text-sm font-semibold text-white/90">Chat on WhatsApp about any product</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-1 flex gap-2 px-3 md:hidden">
        <button type="button" onClick={onChat} className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-brand-dark px-3 text-sm font-bold text-white active:bg-brand-dark/90">
          <Icon name="chat" size={18} /> Chat on WhatsApp
        </button>
        {showServices && (
          <button type="button" onClick={onServices} className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-3 text-sm font-semibold active:bg-ink/5">
            <Icon name="tools" size={18} /> Book a repair
          </button>
        )}
      </div>
    </section>
  )
}
