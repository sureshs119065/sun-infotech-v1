import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

/* Small shared pieces for the owner editors: Field, Toggle, Modal (bottom sheet on phones),
   Confirm dialog. */

export const inputCls =
  'w-full min-h-tap rounded-xl border border-ink/15 bg-white px-3 py-2 text-base text-ink placeholder:text-ink/60 focus:border-brand focus:outline-none disabled:bg-ink/5 disabled:text-ink/70 aria-[invalid=true]:border-red-500'

export const btnPrimary =
  'min-h-tap rounded-pill bg-ink px-5 text-sm font-semibold text-white active:bg-ink/85 disabled:opacity-40'
export const btnGhost =
  'min-h-tap rounded-pill border border-ink/15 bg-white px-4 text-sm font-semibold text-ink active:bg-ink/5 disabled:opacity-40'
export const btnDanger =
  'min-h-tap rounded-pill bg-red-600 px-5 text-sm font-semibold text-white active:bg-red-700 disabled:opacity-40'

export function Field({ label, hint, error, htmlFor, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-bold uppercase tracking-wider text-ink/70">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-ink/70">{hint}</p>
      ) : null}
    </div>
  )
}

export function Toggle({ checked, onChange, label, disabled, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="tap shrink-0 disabled:opacity-40"
    >
      <span className={`relative block h-7 w-12 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-ink/20'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

export function Modal({ open, onClose, title, children, footer, busy = false, wide = false }) {
  const panel = useRef(null)
  const live = useRef({ busy, onClose })
  live.current = { busy, onClose } // always the latest, without re-running the effects below

  // Esc handler: subscribed once per open
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && !live.current.busy && live.current.onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Focus the dialog ONCE when it opens (never on re-render, or typing loses focus after each key)
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => {
      if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true })
    }, 30)
    return () => clearTimeout(t)
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center">
          <motion.button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            className="absolute inset-0 bg-ink/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && onClose()}
          />
          <motion.div
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-offwhite shadow-glass outline-none md:max-h-[88dvh] md:rounded-3xl ${wide ? 'md:max-w-2xl' : 'md:max-w-lg'}`}
            initial={{ y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 48, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-ink/20 md:hidden" aria-hidden="true" />
            <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-3 md:px-6">
              <h2 className="font-display text-2xl font-extrabold leading-none">{title}</h2>
              <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="tap rounded-full bg-white shadow-soft disabled:opacity-40">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
            <div data-modal-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 md:px-6">{children}</div>
            {footer && (
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-ink/10 bg-white/80 px-4 pt-3 md:px-6" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.75rem)' }}>
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Confirm({ open, title, message, confirmLabel = 'Delete', busy, onCancel, onConfirm }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      busy={busy}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className={btnDanger} onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-ink/70">{message}</p>
    </Modal>
  )
}

// focus the first invalid field of the open editor
export const focusFirstError = () =>
  setTimeout(() => document.querySelector('[data-modal-body] [aria-invalid="true"], main [aria-invalid="true"]')?.focus(), 30)
