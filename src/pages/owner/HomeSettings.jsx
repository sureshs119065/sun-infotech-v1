import { useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from '../../store/toastStore'
import { ZONE_KEYS, saveSettings, validateSettings } from '../../lib/ownerData'
import { productTitle } from '../../lib/format'
import { Field, Toggle, btnGhost, btnPrimary, focusFirstError, inputCls } from '../../components/owner/ui'

/* Owner Home page tab (7D): store info, hero text, announcement, WhatsApp number, Maps link,
   featured products, zone labels and zone visibility. Saved to store_settings (id = 1); the
   store picks changes up through the realtime channel in useStoreData. */

const toForm = (s = {}) => ({
  store_name: s.store_name || '',
  hero_title: s.hero_title || '',
  hero_subtitle: s.hero_subtitle || '',
  announcement: s.announcement || '',
  address: s.address || '',
  hours: s.hours || '',
  phone: s.phone || '',
  whatsapp: s.whatsapp || '',
  maps_url: s.maps_url || '',
  featured_product_ids: [...(s.featured_product_ids || [])],
  zone_labels: { laptops: '', mobiles: '', accessories: '', services: '', ...(s.zone_labels || {}) },
  zones_visible: { laptops: true, mobiles: true, accessories: true, services: true, ...(s.zones_visible || {}) },
})

const Section = ({ title, hint, children }) => (
  <section className="rounded-2xl bg-white p-4 shadow-soft">
    <h2 className="font-display text-xl font-extrabold">{title}</h2>
    {hint && <p className="mb-3 text-xs text-ink/70">{hint}</p>}
    <div className={`space-y-3 ${hint ? '' : 'mt-3'}`}>{children}</div>
  </section>
)

export default function HomeSettings() {
  const { settings, products = [], source, liveStatus, reload } = useOutletContext()
  const demo = source !== 'supabase'
  const [form, setForm] = useState(() => toForm(settings))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [q, setQ] = useState('')
  const base = useRef(JSON.stringify(toForm(settings)))

  const dirty = JSON.stringify(form) !== base.current

  // Follow live changes from other devices, but never overwrite what the owner is typing.
  const incoming = JSON.stringify(toForm(settings))
  useEffect(() => {
    if (incoming === base.current) return
    if (JSON.stringify(form) === base.current) setForm(JSON.parse(incoming))
    base.current = incoming
  }, [incoming]) // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before leaving the tab / page with unsaved changes
  useEffect(() => {
    if (!dirty) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const inv = (k) => (errors[k] ? 'true' : undefined)
  const text = (key, props = {}) => ({
    id: `hs-${key}`,
    className: inputCls,
    value: form[key],
    onChange: (e) => set({ [key]: e.target.value }),
    'aria-invalid': inv(key),
    autoComplete: 'off',
    ...props,
  })

  const featuredList = useMemo(() => {
    const term = q.trim().toLowerCase()
    return products.filter((p) => !term || `${p.name} ${p.brand}`.toLowerCase().includes(term))
  }, [products, q])
  const realIds = useMemo(() => new Set(products.filter((p) => !String(p.id).startsWith('seed-')).map((p) => p.id)), [products])

  const toggleFeatured = (id) =>
    setForm((f) => {
      const on = f.featured_product_ids.includes(id)
      if (!on && f.featured_product_ids.length >= 8) {
        toast.info('Up to 8 featured products')
        return f
      }
      return { ...f, featured_product_ids: on ? f.featured_product_ids.filter((x) => x !== id) : [...f.featured_product_ids, id] }
    })

  const save = async (e) => {
    e?.preventDefault()
    if (saving || demo) return
    // Drop featured ids of products that no longer exist
    const cleaned = { ...form, featured_product_ids: form.featured_product_ids.filter((id) => realIds.has(id)) }
    const res = validateSettings(cleaned)
    if (!res.ok) {
      setErrors(res.errors)
      toast.error(res.errors['zones_visible'] || 'Please fix the highlighted fields')
      return focusFirstError()
    }
    setErrors({})
    setSaving(true)
    try {
      const saved = await saveSettings(res.data)
      const next = toForm(saved)
      base.current = JSON.stringify(next)
      setForm(next)
      toast.success('Saved. The store updates live.')
      if (liveStatus !== 'live') reload()
    } catch (e2) {
      toast.error(e2.message)
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setForm(JSON.parse(base.current))
    setErrors({})
  }

  return (
    <form onSubmit={save} noValidate className="mx-auto w-full max-w-3xl px-4 pt-5 md:px-8 md:pt-8">
      <h1 className="font-display text-3xl font-extrabold">Home page</h1>
      <p className="mb-4 text-xs text-ink/70">Everything customers see on the storefront. Changes go live as soon as you save.</p>

      {demo && (
        <p className="mb-4 rounded-2xl bg-wood/15 px-4 py-3 text-sm text-ink/80" role="status">Demo data is showing because Supabase is not connected, so saving is turned off.</p>
      )}

      <div className="space-y-4">
        <Section title="Store & hero">
          <Field label="Store name" htmlFor="hs-store_name" error={errors.store_name}><input {...text('store_name')} placeholder="Sun Infotech" /></Field>
          <Field label="Hero title" htmlFor="hs-hero_title" error={errors.hero_title}><input {...text('hero_title')} placeholder="Computers, Phones & Repairs" /></Field>
          <Field label="Hero subtitle" htmlFor="hs-hero_subtitle" error={errors.hero_subtitle}><input {...text('hero_subtitle')} placeholder="Walk through our store, pick your device, finish on WhatsApp." /></Field>
          <Field label="Announcement banner" htmlFor="hs-announcement" error={errors.announcement} hint="Leave empty to hide the banner">
            <input {...text('announcement')} placeholder="Free diagnosis on all repairs this month" />
          </Field>
        </Section>

        <Section title="Contact">
          <Field label="WhatsApp number" htmlFor="hs-whatsapp" error={errors.whatsapp} hint="Country code + number, no +. Orders and bookings open this chat.">
            <input {...text('whatsapp')} inputMode="tel" placeholder="919876543210" />
          </Field>
          <Field label="Phone (shown to customers)" htmlFor="hs-phone" error={errors.phone}><input {...text('phone')} inputMode="tel" placeholder="+91 98765 43210" /></Field>
          <Field label="Address" htmlFor="hs-address" error={errors.address}><input {...text('address')} placeholder="12 Main Road, Avinashi, Tamil Nadu" /></Field>
          <Field label="Opening hours" htmlFor="hs-hours" error={errors.hours}><input {...text('hours')} placeholder="Mon-Sat 10:00 AM - 8:00 PM" /></Field>
          <Field label="Google Maps link" htmlFor="hs-maps_url" error={errors.maps_url}><input {...text('maps_url')} inputMode="url" placeholder="https://maps.google.com/…" /></Field>
        </Section>

        <Section title="Zones" hint="Rename the signs in the 3D store and hide zones you do not use.">
          {ZONE_KEYS.map(({ key, name }) => (
            <div key={key} className="grid grid-cols-[1fr_auto] items-end gap-3">
              <Field label={`${name} sign`} htmlFor={`hs-zone-${key}`} error={errors[`zone_labels.${key}`]}>
                <input
                  id={`hs-zone-${key}`}
                  className={inputCls}
                  value={form.zone_labels[key]}
                  aria-invalid={inv(`zone_labels.${key}`)}
                  onChange={(e) => set({ zone_labels: { ...form.zone_labels, [key]: e.target.value } })}
                  autoComplete="off"
                />
              </Field>
              <div className="flex min-h-tap items-center gap-2">
                <span className="text-xs font-semibold text-ink/70">{form.zones_visible[key] ? 'Shown' : 'Hidden'}</span>
                <Toggle checked={form.zones_visible[key]} onChange={(v) => set({ zones_visible: { ...form.zones_visible, [key]: v } })} label={`Show ${name} zone`} />
              </div>
            </div>
          ))}
          {errors.zones_visible && <p className="text-xs font-semibold text-red-600" role="alert">{errors.zones_visible}</p>}
        </Section>

        <Section title="Featured products" hint={`${form.featured_product_ids.filter((id) => realIds.has(id)).length}/8 selected`}>
          {products.length === 0 ? (
            <p className="rounded-xl bg-offwhite px-3 py-4 text-center text-sm text-ink/70">Add products first.</p>
          ) : (
            <>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search featured products" className={inputCls} />
              <ul className="max-h-72 divide-y divide-ink/5 overflow-y-auto overscroll-contain rounded-xl border border-ink/10">
                {featuredList.map((p) => {
                  const real = realIds.has(p.id)
                  const on = form.featured_product_ids.includes(p.id)
                  return (
                    <li key={p.id}>
                      <label className={`flex min-h-[48px] cursor-pointer items-center gap-3 px-3 py-2 ${real ? '' : 'opacity-50'}`}>
                        <input type="checkbox" className="h-5 w-5 accent-[#16A34A]" checked={on} disabled={!real} onChange={() => toggleFeatured(p.id)} />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{productTitle(p)}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </Section>
      </div>

      {/* Sticky save bar (thumb zone, above the phone tab bar) */}
      <div className="sticky bottom-0 -mx-4 mt-5 flex items-center justify-between gap-3 border-t border-ink/10 bg-offwhite/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <p className="text-xs font-semibold text-ink/70" role="status">{dirty ? 'Unsaved changes' : 'All changes saved'}</p>
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={reset} disabled={!dirty || saving}>Reset</button>
          <button type="submit" className={btnPrimary} disabled={!dirty || saving || demo}>{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </div>
    </form>
  )
}
