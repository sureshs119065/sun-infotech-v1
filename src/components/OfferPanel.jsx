import { useEffect, useMemo, useRef } from 'react'
import { Modal } from './owner/ui'
import { useOfferStore } from '../store/offerStore'
import { activeOffers, kindOf, offerDates } from '../lib/offers'
import { buildOfferMessage, openWhatsApp } from '../lib/whatsapp'
import { toast } from '../store/toastStore'

/* Offers list (step 12): opened from a stand in the 3D store, the "Offers" chip or the Classic Shop
   section. Each card: owner image, occasion, badge, dates and "Ask on WhatsApp". */

export function OfferArt({ offer, className = '', fit = 'cover', eager = false }) {
  const k = kindOf(offer.kind)
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: `linear-gradient(160deg, ${k.a}, ${k.b})` }}>
      {offer.image_url ? (
        <img src={offer.image_url} alt={`${offer.title} offer`} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} className={`h-full w-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`} />
      ) : (
        <div className="grid h-full w-full place-items-center p-4 text-center text-white">
          <div>
            <p className="text-5xl" aria-hidden="true">{k.emoji}</p>
            {offer.badge && <p className="mt-2 font-display text-3xl font-extrabold leading-none drop-shadow">{offer.badge}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function Card({ offer, settings, highlighted }) {
  const k = kindOf(offer.kind)
  const dates = offerDates(offer)
  const ask = () => {
    const res = openWhatsApp(buildOfferMessage({ offer, settings }), settings)
    if (!res.ok) toast.error(res.error)
  }
  return (
    <li data-offer={offer.id} className={`overflow-hidden rounded-3xl bg-white shadow-soft ${highlighted ? 'ring-2 ring-brand' : ''}`}>
      <OfferArt offer={offer} className="aspect-[4/3] w-full" />
      <div className="space-y-1.5 p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/70"><span aria-hidden="true">{k.emoji}</span> {k.label}</p>
        <h3 className="font-display text-2xl font-extrabold leading-tight">{offer.title}</h3>
        {offer.badge && <p className="inline-block rounded-pill px-3 py-1 text-sm font-extrabold text-white" style={{ background: `linear-gradient(90deg, ${k.a}, ${k.b})` }}>{offer.badge}</p>}
        {offer.subtitle && <p className="text-sm text-ink/80">{offer.subtitle}</p>}
        {dates && <p className="text-xs font-semibold text-ink/70">{dates}</p>}
        <button type="button" onClick={ask} className="mt-2 min-h-[48px] w-full rounded-pill bg-brand-dark text-sm font-bold text-white active:bg-brand-dark/90">Ask on WhatsApp</button>
      </div>
    </li>
  )
}

export default function OfferPanel({ offers = [], settings }) {
  const open = useOfferStore((s) => s.open)
  const activeId = useOfferStore((s) => s.activeId)
  const close = useOfferStore((s) => s.close)
  const list = useMemo(() => activeOffers(offers), [offers])
  const box = useRef(null)

  useEffect(() => {
    if (!open || !activeId) return
    const t = setTimeout(() => box.current?.querySelector(`[data-offer="${CSS.escape(activeId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 260)
    return () => clearTimeout(t)
  }, [open, activeId])

  // an offer that expires or is hidden while the panel is open closes it when none are left
  useEffect(() => {
    if (open && list.length === 0) close()
  }, [open, list.length, close])

  return (
    <Modal open={open && list.length > 0} onClose={close} title="Offers" wide>
      <ul ref={box} className="grid gap-3 pt-1 md:grid-cols-2">
        {list.map((o) => <Card key={o.id} offer={o} settings={settings} highlighted={o.id === activeId && list.length > 1} />)}
      </ul>
    </Modal>
  )
}
