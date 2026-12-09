import { safeHttpUrl } from '../lib/safeUrl'
import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { useCameraStore } from '../store/cameraStore'
import useViewport from '../hooks/useViewport'

const digits = (v) => String(v || '').replace(/\D/g, '')

function Row({ label, children }) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[0.2em] text-wood-dark uppercase">{label}</p>
      <div className="mt-0.5 text-[15px] leading-snug text-ink">{children}</div>
    </div>
  )
}

function Action({ href, children, primary }) {
  return (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel="noopener noreferrer"
      className={`tap flex-1 rounded-pill px-3 text-sm font-semibold ${
        primary ? 'bg-brand-dark text-white' : 'bg-ink text-offwhite'
      }`}
    >
      {children}
    </a>
  )
}

// Store info: bottom sheet on phones, popover above the navbar on desktop.
// Rendered inside the navbar wrapper so it stacks right above the pill.
export default function InfoPanel({ open, onClose, settings }) {
  const { isMobile } = useViewport()
  const setUiOpen = useCameraStore((s) => s.setUiOpen)
  const ref = useRef(null)
  const drag = useDragControls()

  useEffect(() => {
    if (!open) return
    setUiOpen(true)
    ref.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      setUiOpen(false)
    }
  }, [open, onClose, setUiOpen])

  const wa = digits(settings?.whatsapp || import.meta.env.VITE_OWNER_WHATSAPP)
  const waHref = wa ? `https://wa.me/${wa}?text=${encodeURIComponent('Hi, I have a question about your store.')}` : null
  const tel = String(settings?.phone || '').replace(/[^\d+]/g, '')
  const name = settings?.store_name || 'Sun Infotech'

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            key="scrim"
            type="button"
            aria-label="Close store info"
            tabIndex={-1}
            onClick={onClose}
            className="fixed inset-0 -z-10 pointer-events-auto cursor-default"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ background: isMobile ? 'rgba(17,17,17,0.25)' : 'transparent' }}
          />
          <motion.div
            key="panel"
            ref={ref}
            id="store-info-panel"
            role="dialog"
            aria-label="Store information"
            tabIndex={-1}
            className="pointer-events-auto w-[min(100%,400px)] rounded-[28px] bg-white/90 backdrop-blur-xl border border-white shadow-glass p-5 outline-none"
            initial={{ opacity: 0, y: isMobile ? 40 : 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isMobile ? 40 : 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            drag={isMobile ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 80 || info.velocity.y > 500) onClose()
            }}
          >
            {isMobile && (
              <div
                className="-mt-3 mb-2 flex justify-center py-3 touch-none cursor-grab"
                onPointerDown={(e) => drag.start(e)}
                aria-hidden="true"
              >
                <span className="h-1.5 w-10 rounded-full bg-beige" />
              </div>
            )}
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold tracking-wide uppercase">{name}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="tap -mr-2 -mt-2 rounded-full text-ink/70">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {settings?.address && <Row label="Address">{settings.address}</Row>}
              {settings?.hours && <Row label="Hours">{settings.hours}</Row>}
              {settings?.phone && (
                <Row label="Phone">
                  <a href={`tel:${tel}`} className="underline underline-offset-2">{settings.phone}</a>
                </Row>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {waHref && <Action href={waHref} primary>WhatsApp</Action>}
              {tel && <Action href={`tel:${tel}`}>Call</Action>}
              {safeHttpUrl(settings?.maps_url) && <Action href={safeHttpUrl(settings.maps_url)}>Directions</Action>}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
