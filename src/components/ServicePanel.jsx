import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { useServiceStore } from '../store/serviceStore'
import { useCameraStore } from '../store/cameraStore'
import { formatPrice } from '../lib/format'
import { buildServiceMessage, openWhatsApp, getWhatsAppNumber } from '../lib/whatsapp'
import { toast } from '../store/toastStore'
import useViewport from '../hooks/useViewport'

/* Service Desk panel (7A). Lists every ACTIVE row of the services table (nothing hardcoded).
   "Book on WhatsApp" is never disabled: it opens wa.me with the details prefilled. Optional device,
   issue and date/time fields. No IDs, no storage, no tracking. Bottom sheet on phones. */

const Icon = ({ d, size = 20 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const field =
  'mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-base text-ink placeholder:text-ink/60 outline-none focus:border-brand'

export function ServiceCard({ service, settings }) {
  const [more, setMore] = useState(false)
  const [device, setDevice] = useState('')
  const [issue, setIssue] = useState('')
  const [when, setWhen] = useState('')
  const price = Number(service.price_from) || 0
  const id = `svc-${service.id}`

  const book = () => {
    const text = buildServiceMessage({
      service: { name: service.name, price_from: price, duration: service.duration },
      device,
      issue,
      when,
      settings,
    })
    const res = openWhatsApp(text, settings)
    if (res.ok) toast.success('Message opened in WhatsApp')
    else toast.error(`${res.error}. Please call the store instead.`)
  }

  return (
    <li className="rounded-2xl bg-offwhite p-4">
      <h3 className="font-display text-xl font-extrabold leading-tight text-ink">{service.name}</h3>
      {service.description && <p className="mt-1 text-sm leading-snug text-ink/65">{service.description}</p>}

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
        {price > 0 && <span className="rounded-pill bg-ink px-2.5 py-1 text-white">From {formatPrice(price)}</span>}
        {service.duration && <span className="rounded-pill bg-white px-2.5 py-1 text-ink/70">{service.duration}</span>}
      </div>

      <button
        type="button"
        onClick={() => setMore((m) => !m)}
        aria-expanded={more}
        aria-controls={`${id}-more`}
        className="mt-3 flex min-h-tap w-full items-center justify-between rounded-xl text-left text-sm font-semibold text-ink/70"
      >
        <span>Add device, issue or time (optional)</span>
        <span className={`transition-transform ${more ? 'rotate-180' : ''}`}><Icon d="M6 9l6 6 6-6" size={18} /></span>
      </button>

      {more && (
        <div id={`${id}-more`} className="space-y-2.5 pb-1">
          <label className="block text-xs font-bold uppercase tracking-wider text-wood-dark">
            Device
            <input className={field} value={device} onChange={(e) => setDevice(e.target.value)} maxLength={80} placeholder="e.g. iPhone 13, HP Pavilion" autoComplete="off" />
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-wood-dark">
            Issue
            <textarea className={`${field} resize-none`} rows={2} value={issue} onChange={(e) => setIssue(e.target.value)} maxLength={300} placeholder="e.g. Screen cracked, touch not working" />
          </label>
          <label className="block text-xs font-bold uppercase tracking-wider text-wood-dark">
            Preferred date / time
            <input className={field} value={when} onChange={(e) => setWhen(e.target.value)} maxLength={60} placeholder="e.g. Tomorrow 5 PM" autoComplete="off" />
          </label>
        </div>
      )}

      <button
        type="button"
        onClick={book}
        className="mt-2 min-h-[52px] w-full rounded-pill bg-brand-dark px-4 text-base font-bold text-white active:bg-brand-dark/90"
      >
        Book on WhatsApp
      </button>
    </li>
  )
}

export default function ServicePanel({ services = [], settings }) {
  const open = useServiceStore((s) => s.open)
  const close = useServiceStore((s) => s.closePanel)
  const mode = useCameraStore((s) => s.mode)
  const setUiOpen = useCameraStore((s) => s.setUiOpen)
  const { isMobile } = useViewport()
  const ref = useRef(null)
  const lastFocus = useRef(null)
  const drag = useDragControls()

  const list = useMemo(
    () =>
      services
        .filter((s) => s.active !== false)
        .slice()
        .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)),
    [services]
  )

  // Leaving the Service Desk (another tab, Back) closes the panel
  useEffect(() => {
    if (open && mode !== 'services') close()
  }, [open, mode, close])

  // While open: Esc closes only the panel, focus moves in and returns to the opener
  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    setUiOpen(true)
    ref.current?.focus()
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      setUiOpen(false)
      lastFocus.current?.focus?.()
    }
  }, [open, close, setUiOpen])

  const noNumber = !getWhatsAppNumber(settings)
  const tel = String(settings?.phone || '').replace(/[^\d+]/g, '')

  const handle = isMobile ? (
    <div className="shrink-0 grid h-8 cursor-grab place-items-center" style={{ touchAction: 'none' }} onPointerDown={(e) => drag.start(e)} aria-hidden="true">
      <span className="h-1.5 w-10 rounded-full bg-ink/20" />
    </div>
  ) : (
    <div className="h-3 shrink-0" />
  )

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="svc-bg"
            className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={close}
            aria-hidden="true"
          />
          <motion.aside
            key="svc-panel"
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="svc-title"
            className={`fixed z-[61] flex flex-col bg-white shadow-glass outline-none ${
              isMobile ? 'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[28px]' : 'bottom-4 right-4 top-4 w-[28rem] overflow-hidden rounded-[28px]'
            }`}
            initial={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
            animate={isMobile ? { y: 0 } : { x: 0, opacity: 1 }}
            exit={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            drag={isMobile ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => (info.offset.y > 120 || info.velocity.y > 500) && close()}
          >
            {handle}
            <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-2">
              <div className="min-w-0">
                <h2 id="svc-title" className="font-display text-2xl font-extrabold text-ink">Repair &amp; Services</h2>
                <p className="text-xs text-ink/70">Book in one tap, confirm on WhatsApp</p>
              </div>
              <button type="button" onClick={close} aria-label="Close services" className="tap shrink-0 rounded-full bg-ink/5 text-ink active:bg-ink/10">
                <Icon d="M6 6l12 12M18 6L6 18" />
              </button>
            </header>

            {list.length === 0 ? (
              <div className="grid min-h-[14rem] flex-1 place-items-center px-8 pb-10 text-center">
                <div>
                  <p className="font-display text-xl font-extrabold text-ink">No services listed right now</p>
                  <p className="mt-1 text-sm text-ink/70">Message the store and we will help.</p>
                  {!noNumber && (
                    <button
                      type="button"
                      onClick={() => openWhatsApp('Hi! I need help with a repair.', settings)}
                      className="mt-5 min-h-[48px] rounded-pill bg-brand-dark px-6 text-sm font-bold text-white"
                    >
                      Message on WhatsApp
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <ul className="flex-1 min-h-0 space-y-2.5 overflow-y-auto overscroll-contain px-5 pb-3" aria-label="Services">
                {list.map((s) => (
                  <ServiceCard key={s.id} service={s} settings={settings} />
                ))}
              </ul>
            )}

            {(noNumber || tel) && (
              <footer className="shrink-0 border-t border-ink/5 px-5 pt-2.5 text-center text-xs text-ink/70" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}>
                {noNumber ? 'WhatsApp number is not set. ' : 'Prefer a call? '}
                {tel && <a href={`tel:${tel}`} className="font-semibold text-ink underline underline-offset-2">Call {settings?.phone}</a>}
              </footer>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
