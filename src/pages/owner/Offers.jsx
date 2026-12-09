import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from '../../store/toastStore'
import { MAX_IMAGE_MB, deleteOffer, removeImages, saveOffer, setOfferActive, uploadOfferImage, validateOffer } from '../../lib/ownerData'
import { OFFER_KINDS, kindOf, offerDates, offerStatus } from '../../lib/offers'
import { Confirm, Field, Modal, Toggle, btnGhost, btnPrimary, focusFirstError, inputCls } from '../../components/owner/ui'

/* Owner Offers tab (step 12): Diwali, Pongal, New Year and general offers. The uploaded image is
   printed on the offer stand in the 3D store and shown in the Offers section of the Classic Shop. */

const STATUS = {
  live: ['bg-brand/15 text-brand-dark', 'Live now'],
  scheduled: ['bg-wood/20 text-wood-dark', 'Scheduled'],
  expired: ['bg-ink/10 text-ink/70', 'Expired'],
  hidden: ['bg-ink/10 text-ink/70', 'Hidden'],
}

const blank = () => ({ kind: 'diwali', title: '', subtitle: '', badge: '', image_url: '', starts_on: '', ends_on: '', active: true })
const fromOffer = (o) => ({
  kind: o.kind || 'general',
  title: o.title || '',
  subtitle: o.subtitle || '',
  badge: o.badge || '',
  image_url: o.image_url || '',
  starts_on: o.starts_on || '',
  ends_on: o.ends_on || '',
  active: o.active !== false,
})

function OfferForm({ open, offer, offers, onClose, onSaved }) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const uploaded = useRef([])
  const fileRef = useRef(null)
  const editing = Boolean(offer)

  useEffect(() => {
    if (!open) return
    setForm(offer ? fromOffer(offer) : blank())
    setErrors({})
    setBusy(false)
    uploaded.current = []
  }, [open, offer?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const err = (k) => errors[k]
  const inv = (k) => (errors[k] ? 'true' : undefined)

  const close = async () => {
    if (busy) return
    const orphans = uploaded.current
    uploaded.current = []
    onClose()
    if (orphans.length) await removeImages(orphans)
  }

  const pick = async (file) => {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadOfferImage(file)
      uploaded.current.push(url)
      set({ image_url: url })
    } catch (e) {
      toast.error(e.message)
    } finally {
      setUploading(false)
    }
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (busy || uploading) return
    const res = validateOffer(form)
    if (!res.ok) {
      setErrors(res.errors)
      toast.error('Please fix the highlighted fields')
      focusFirstError()
      return
    }
    setBusy(true)
    try {
      const next = Math.max(0, ...offers.map((o) => Number(o.sort_order) || 0)) + 1
      const saved = await saveOffer(offer?.id, res.data, next)
      const gone = [offer?.image_url, ...uploaded.current].filter((u) => u && u !== res.data.image_url)
      uploaded.current = []
      const stillUsed = (u) => offers.some((o) => o.id !== offer?.id && o.image_url === u)
      await removeImages([...new Set(gone)].filter((u) => !stillUsed(u)))
      toast.success(editing ? 'Offer updated' : 'Offer added')
      onSaved?.(saved)
      onClose()
    } catch (e2) {
      toast.error(e2.message)
    } finally {
      setBusy(false)
    }
  }

  const kind = kindOf(form.kind)

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      wide
      title={editing ? 'Edit offer' : 'Add offer'}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" form="offer-form" className={btnPrimary} disabled={busy || uploading}>
            {busy ? 'Saving…' : uploading ? 'Uploading…' : editing ? 'Save changes' : 'Add offer'}
          </button>
        </>
      }
    >
      <form id="offer-form" onSubmit={submit} noValidate className="space-y-4 pt-1">
        <fieldset>
          <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-ink/70">Occasion</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {OFFER_KINDS.map((k) => (
              <button
                key={k.value}
                type="button"
                aria-pressed={form.kind === k.value}
                onClick={() => set({ kind: k.value })}
                className={`min-h-tap rounded-xl px-2 text-sm font-semibold ${form.kind === k.value ? 'bg-ink text-white' : 'bg-white text-ink/70 shadow-soft'}`}
              >
                <span aria-hidden="true">{k.emoji}</span> {k.label}
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Offer title" htmlFor="of-title" error={err('title')}>
          <input id="of-title" className={inputCls} value={form.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={inv('title')} placeholder="Diwali Dhamaka" autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Big badge" htmlFor="of-badge" error={err('badge')} hint="e.g. UP TO 20% OFF">
            <input id="of-badge" className={inputCls} value={form.badge} onChange={(e) => set({ badge: e.target.value })} aria-invalid={inv('badge')} placeholder="UP TO 20% OFF" autoComplete="off" />
          </Field>
          <Field label="Short line" htmlFor="of-sub" error={err('subtitle')}>
            <input id="of-sub" className={inputCls} value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} aria-invalid={inv('subtitle')} placeholder="On laptops and phones" autoComplete="off" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts on" htmlFor="of-from" error={err('starts_on')} hint="Empty = starts now">
            <input id="of-from" type="date" className={inputCls} value={form.starts_on} onChange={(e) => set({ starts_on: e.target.value })} aria-invalid={inv('starts_on')} />
          </Field>
          <Field label="Ends on" htmlFor="of-to" error={err('ends_on')} hint="Empty = no end date">
            <input id="of-to" type="date" className={inputCls} value={form.ends_on} onChange={(e) => set({ ends_on: e.target.value })} aria-invalid={inv('ends_on')} />
          </Field>
        </div>

        <section aria-label="Offer image">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Stand image</h3>
            <button type="button" className="tap text-sm font-semibold text-brand-dark" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {form.image_url ? 'Replace' : '+ Upload'}
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
          {form.image_url || uploading ? (
            <div className="flex gap-3">
              <div className="relative aspect-[3/4] w-32 shrink-0 overflow-hidden rounded-xl bg-white shadow-soft">
                {form.image_url && <img src={form.image_url} alt="Offer banner preview" className="h-full w-full object-cover" />}
                {uploading && <div className="absolute inset-0 grid animate-pulse place-items-center bg-beige/70 text-xs font-semibold">Uploading…</div>}
              </div>
              <div className="flex flex-1 flex-col justify-end gap-2">
                <p className="text-xs text-ink/70">This is printed on the stand in the store. Portrait (3:4) works best.</p>
                <button type="button" className="min-h-tap w-fit rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 active:bg-red-100" onClick={() => set({ image_url: '' })}>Remove image</button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-[110px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink/20 bg-white px-3 text-center text-sm text-ink/70 active:bg-ink/5">
              Tap to upload the banner
              <span className="text-xs">Portrait poster, {MAX_IMAGE_MB} MB max. Without an image a {kind.label} banner is drawn for you.</span>
            </button>
          )}
        </section>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-1 shadow-soft">
          <label htmlFor="of-active" className="py-2 text-sm font-semibold">Show in the store</label>
          <Toggle id="of-active" checked={form.active} onChange={(active) => set({ active })} label="Show in the store" />
        </div>
      </form>
    </Modal>
  )
}

function Card({ o, busy, onEdit, onToggle, onDelete }) {
  const k = kindOf(o.kind)
  const [cls, text] = STATUS[offerStatus(o)]
  const dates = offerDates(o)
  return (
    <li className="rounded-2xl bg-white p-3 shadow-soft">
      <div className="flex gap-3">
        <div className="relative aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl" style={{ background: `linear-gradient(160deg, ${k.a}, ${k.b})` }}>
          {o.image_url ? <img src={o.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-3xl" aria-hidden="true">{k.emoji}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink/70">{k.emoji} {k.label}</p>
          <p className="line-clamp-2 text-base font-bold leading-snug">{o.title}</p>
          {o.badge && <p className="mt-0.5 text-sm font-extrabold text-wood-dark">{o.badge}</p>}
          {o.subtitle && <p className="line-clamp-2 text-xs text-ink/70">{o.subtitle}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className={`rounded-pill px-2 py-0.5 text-xs font-bold ${cls}`}>{text}</span>
            {dates && <span className="text-xs text-ink/70">{dates}</span>}
          </div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <button type="button" disabled={busy} onClick={onEdit} className="min-h-tap rounded-xl bg-ink text-sm font-semibold text-white active:bg-ink/85 disabled:opacity-40">Edit</button>
        <button type="button" disabled={busy} onClick={onToggle} className="min-h-tap rounded-xl bg-offwhite text-sm font-semibold active:bg-ink/10 disabled:opacity-40">{o.active === false ? 'Show' : 'Hide'}</button>
        <button type="button" disabled={busy} onClick={onDelete} className="min-h-tap rounded-xl bg-red-50 text-sm font-semibold text-red-700 active:bg-red-100 disabled:opacity-40">Delete</button>
      </div>
    </li>
  )
}

export default function Offers() {
  const { offers = [], loading, source, liveStatus, reload } = useOutletContext()
  const [editor, setEditor] = useState({ open: false, offer: null })
  const [toDelete, setToDelete] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const demo = source !== 'supabase'
  const refresh = () => liveStatus !== 'live' && reload()

  const toggle = async (o) => {
    setBusyId(o.id)
    try {
      await setOfferActive(o.id, o.active === false)
      toast.success(o.active === false ? 'Offer is visible' : 'Offer hidden')
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteOffer(toDelete, offers)
      toast.success('Offer deleted')
      setToDelete(null)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Offers</h1>
          <p className="text-xs text-ink/70">Diwali, Pongal, New Year and store offers{loading ? ' · loading…' : ''}</p>
        </div>
        <button type="button" className={btnPrimary} disabled={demo} onClick={() => setEditor({ open: true, offer: null })}>+ Add offer</button>
      </div>

      {demo && (
        <p className="rounded-2xl bg-wood/15 px-4 py-3 text-sm text-ink/80" role="status">
          Demo data is showing because Supabase is not connected, so editing is turned off.
        </p>
      )}
      <p className="rounded-2xl bg-white px-4 py-3 text-sm text-ink/80 shadow-soft">
        Live offers appear on stands near the store entrance (up to 4) and in the Offers list on the home page. For product discounts, open a product and use the Discount box.
      </p>

      {offers.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-soft">
          <p className="font-semibold">No offers yet.</p>
          {!demo && <p className="mt-1 text-sm text-ink/70">Tap “Add offer” to put your Diwali or Pongal banner on the store stand.</p>}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {offers.map((o) => (
            <Card key={o.id} o={o} busy={busyId === o.id || demo} onEdit={() => setEditor({ open: true, offer: o })} onToggle={() => toggle(o)} onDelete={() => setToDelete(o)} />
          ))}
        </ul>
      )}

      <OfferForm open={editor.open} offer={editor.offer} offers={offers} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSaved={refresh} />
      <Confirm
        open={Boolean(toDelete)}
        title="Delete offer?"
        message={toDelete ? `“${toDelete.title}” will be removed from the store right away. This cannot be undone.` : ''}
        busy={deleting}
        onCancel={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
