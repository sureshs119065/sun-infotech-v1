import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from '../../store/toastStore'
import { deleteService, reorderServices, saveService, setServiceActive, validateService } from '../../lib/ownerData'
import { formatPrice } from '../../lib/format'
import { Confirm, Field, Modal, Toggle, btnGhost, btnPrimary, focusFirstError, inputCls } from '../../components/owner/ui'

/* Owner Services tab (7D): the ONLY place service types are created. Add, edit, delete,
   reorder (up / down) and hide / show. The store's Service Desk lists only active rows. */

const blank = { name: '', description: '', price_from: '', duration: '' }

function ServiceForm({ open, service, onClose, onSave }) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open) return
    setForm(service ? { name: service.name, description: service.description || '', price_from: String(service.price_from ?? ''), duration: service.duration || '' } : blank)
    setErrors({})
    setBusy(false)
  }, [open, service?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const inv = (k) => (errors[k] ? 'true' : undefined)

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const res = validateService(form)
    if (!res.ok) {
      setErrors(res.errors)
      toast.error('Please fix the highlighted fields')
      return focusFirstError()
    }
    setBusy(true)
    try {
      await onSave(res.data)
      onClose()
    } catch (e2) {
      toast.error(e2.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      title={service ? 'Edit service' : 'Add service'}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="service-form" className={btnPrimary} disabled={busy}>{busy ? 'Saving…' : service ? 'Save changes' : 'Add service'}</button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} noValidate className="space-y-4 pt-1">
        <Field label="Name" htmlFor="sf-name" error={errors.name}>
          <input id="sf-name" className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={inv('name')} placeholder="Screen Replacement" autoComplete="off" />
        </Field>
        <Field label="Description" htmlFor="sf-desc" error={errors.description} hint={`${form.description.length}/300`}>
          <textarea id="sf-desc" rows={3} className={`${inputCls} resize-none`} value={form.description} onChange={(e) => set({ description: e.target.value })} aria-invalid={inv('description')} placeholder="What is included, which devices, warranty…" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From price (₹)" htmlFor="sf-price" error={errors.price_from}>
            <input id="sf-price" className={inputCls} inputMode="decimal" value={form.price_from} onChange={(e) => set({ price_from: e.target.value })} aria-invalid={inv('price_from')} placeholder="1499" />
          </Field>
          <Field label="Duration" htmlFor="sf-dur" error={errors.duration}>
            <input id="sf-dur" className={inputCls} value={form.duration} onChange={(e) => set({ duration: e.target.value })} aria-invalid={inv('duration')} placeholder="1-2 hours" autoComplete="off" />
          </Field>
        </div>
      </form>
    </Modal>
  )
}

const Arrow = ({ dir, ...p }) => (
  <button type="button" {...p} className="tap rounded-full bg-offwhite text-ink/70 active:bg-ink/10 disabled:opacity-25">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'up' ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
    </svg>
  </button>
)

export default function Services() {
  const { services = [], source, liveStatus, reload, loading } = useOutletContext()
  const [editor, setEditor] = useState({ open: false, service: null })
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [pending, setPending] = useState(null) // id being changed
  const [moving, setMoving] = useState(false)

  const demo = source !== 'supabase'
  const refresh = () => liveStatus !== 'live' && reload()
  const list = useMemo(() => services.slice().sort((a, b) => a.sort_order - b.sort_order || (a.created_at || '').localeCompare(b.created_at || '')), [services])
  const activeCount = list.filter((s) => s.active !== false).length

  const save = async (payload) => {
    const next = list.length ? Math.max(...list.map((s) => Number(s.sort_order) || 0)) + 1 : 1
    await saveService(editor.service?.id, payload, next)
    toast.success(editor.service ? 'Service updated' : 'Service added')
    refresh()
  }

  const toggle = async (s, active) => {
    setPending(s.id)
    try {
      await setServiceActive(s.id, active)
      toast.success(active ? `“${s.name}” is visible` : `“${s.name}” is hidden`)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setPending(null)
    }
  }

  const move = async (i, d) => {
    const j = i + d
    if (j < 0 || j >= list.length || moving) return
    const next = list.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    setMoving(true)
    try {
      await reorderServices(next)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setMoving(false)
    }
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteService(toDelete.id)
      toast.success('Service deleted')
      setToDelete(null)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-5 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Services</h1>
          <p className="text-xs text-ink/70">{activeCount} visible{list.length > activeCount ? ` · ${list.length - activeCount} hidden` : ''}{loading ? ' · loading…' : ''}</p>
        </div>
        <button type="button" className={btnPrimary} disabled={demo} onClick={() => setEditor({ open: true, service: null })}>+ Add service</button>
      </div>

      {demo && (
        <p className="rounded-2xl bg-wood/15 px-4 py-3 text-sm text-ink/80" role="status">Demo data is showing because Supabase is not connected, so editing is turned off.</p>
      )}

      {list.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-soft">
          <p className="font-semibold">No services yet.</p>
          <p className="mt-1 text-sm text-ink/70">Customers see only the services you add here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((s, i) => {
            const hidden = s.active === false
            return (
              <li key={s.id} className={`rounded-2xl bg-white p-3 shadow-soft ${hidden ? 'opacity-70' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="flex shrink-0 flex-col gap-1">
                    <Arrow dir="up" aria-label={`Move ${s.name} up`} disabled={demo || moving || i === 0} onClick={() => move(i, -1)} />
                    <Arrow dir="down" aria-label={`Move ${s.name} down`} disabled={demo || moving || i === list.length - 1} onClick={() => move(i, 1)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold leading-snug">
                      {s.name}
                      {hidden && <span className="ml-2 rounded-pill bg-ink/10 px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-ink/70">Hidden</span>}
                    </p>
                    {s.description && <p className="mt-0.5 line-clamp-2 text-sm text-ink/70">{s.description}</p>}
                    <p className="mt-1 text-xs font-semibold text-ink/70">From {formatPrice(s.price_from)}{s.duration ? ` · ${s.duration}` : ''}</p>
                  </div>
                  <Toggle checked={!hidden} onChange={(v) => toggle(s, v)} label={hidden ? `Show ${s.name}` : `Hide ${s.name}`} disabled={demo || pending === s.id} />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" disabled={demo} onClick={() => setEditor({ open: true, service: s })} className="min-h-tap rounded-xl bg-ink text-sm font-semibold text-white active:bg-ink/85 disabled:opacity-40">Edit</button>
                  <button type="button" disabled={demo} onClick={() => setToDelete(s)} className="min-h-tap rounded-xl bg-red-50 text-sm font-semibold text-red-700 active:bg-red-100 disabled:opacity-40">Delete</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ServiceForm open={editor.open} service={editor.service} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSave={save} />
      <Confirm open={Boolean(toDelete)} title="Delete service?" message={toDelete ? `“${toDelete.name}” will be removed from the Service Desk. Hide it instead if you may need it again.` : ''} busy={deleting} onCancel={() => !deleting && setToDelete(null)} onConfirm={confirmDelete} />
    </div>
  )
}
