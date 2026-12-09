import { useEffect, useRef, useState } from 'react'
import toast from '../../store/toastStore'
import {
  ACCESSORY_TYPES, CATEGORIES, MAX_IMAGES, MAX_IMAGE_MB, VARIANT_HINT,
  removeImages, saveProduct, unreferenced, uploadProductImage, validateProduct,
} from '../../lib/ownerData'
import { DISCOUNT_TYPES, MAX_PERCENT, applyDiscount } from '../../lib/offers'
import { formatPrice } from '../../lib/format'
import { Field, Modal, Toggle, btnGhost, btnPrimary, focusFirstError, inputCls } from './ui'

/* Add / edit product editor. Images upload to the "product-images" bucket as soon as they are
   picked (with a preview); files uploaded but not saved are removed again on cancel. */

const blank = () => ({
  category: 'laptop', brand: '', name: '', price: '', colorway: '', stock: '', featured: false,
  model_url: '', accType: 'headphones', specs: [], variants: [], images: [],
  discountType: 'none', discountValue: '',
  description: '', highlightsText: '', tagsText: '', warranty: '', rating: '', ratingCount: '', hadExtras: false,
})

const fromProduct = (p) => ({
  category: p.category,
  brand: p.brand || '',
  name: p.name || '',
  price: String(p.price ?? ''),
  colorway: p.colorway || '',
  stock: String(p.stock ?? 0),
  featured: Boolean(p.featured),
  model_url: p.model_url || '',
  accType: p.specs?.type || 'headphones',
  specs: Object.entries(p.specs || {}).filter(([k]) => k !== 'type').map(([key, value]) => ({ key, value: String(value) })),
  variants: (p.variants || []).map((v) => ({ label: v.label, price: String(v.price) })),
  images: [...(p.images || [])],
  discountType: p.discount_type || 'none',
  discountValue: p.discount_value ? String(p.discount_value) : '',
  description: p.description || '',
  highlightsText: (p.highlights || []).join('\n'),
  tagsText: (p.tags || []).join(', '),
  warranty: p.warranty || '',
  rating: p.rating ? String(p.rating) : '',
  ratingCount: p.rating_count ? String(p.rating_count) : '',
  hadExtras: Boolean(p.description || p.highlights?.length || p.rating || p.rating_count || p.warranty || p.tags?.length),
})

const RowBtn = ({ children, ...p }) => (
  <button type="button" {...p} className="tap rounded-full bg-white text-ink/70 shadow-soft active:bg-ink/5 disabled:opacity-30">{children}</button>
)


// Live discount calculator: shows MRP -> discount -> sale price for the base price or every variant
function DiscountBox({ form, set, err, inv }) {
  const rows = form.variants.some((v) => v.label.trim() || String(v.price).trim())
    ? form.variants.filter((v) => v.label.trim() || String(v.price).trim()).map((v) => ({ label: v.label || 'Variant', base: Number(v.price) }))
    : [{ label: 'Price', base: Number(form.price) }]
  const on = form.discountType !== 'none'
  const val = Number(form.discountValue)
  const valid = on && val > 0 && (form.discountType === 'percent' ? val <= MAX_PERCENT : true)
  return (
    <section aria-label="Discount" className="rounded-2xl bg-white p-3 shadow-soft">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink/70">Discount (optional)</h3>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Discount type">
        {DISCOUNT_TYPES.map((d) => (
          <button
            key={d.value}
            type="button"
            aria-pressed={form.discountType === d.value}
            onClick={() => set({ discountType: d.value, ...(d.value === 'none' ? { discountValue: '' } : {}) })}
            className={`min-h-tap rounded-xl px-1 text-sm font-semibold ${form.discountType === d.value ? 'bg-ink text-white' : 'bg-offwhite text-ink/70'}`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {on && (
        <div className="mt-3 space-y-3">
          <Field label={form.discountType === 'percent' ? 'Discount (%)' : 'Discount (₹)'} htmlFor="pf-disc" error={err('discountValue')}>
            <input id="pf-disc" className={inputCls} inputMode="decimal" value={form.discountValue} onChange={(e) => set({ discountValue: e.target.value })} aria-invalid={inv('discountValue')} placeholder={form.discountType === 'percent' ? '10' : '2000'} autoComplete="off" />
          </Field>
          {form.discountType === 'percent' && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick percentages">
              {[5, 10, 15, 20, 25, 30].map((n) => (
                <button key={n} type="button" onClick={() => set({ discountValue: String(n) })} className={`min-h-[36px] rounded-pill px-3 text-xs font-bold ${Number(form.discountValue) === n ? 'bg-brand-dark text-white' : 'bg-offwhite text-ink/80'}`}>{n}%</button>
              ))}
            </div>
          )}

          <div className="overflow-hidden rounded-xl bg-offwhite" aria-live="polite">
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 px-3 pt-2 text-[10px] font-bold uppercase tracking-wider text-ink/60">
              <span>Item</span><span className="text-right">MRP</span><span className="text-right">Sale price</span>
            </div>
            <ul className="divide-y divide-ink/5">
              {rows.map((r, i) => {
                const ok = valid && r.base > 0
                const sale = ok ? applyDiscount(r.base, form.discountType, val) : r.base
                const save = Math.max(0, r.base - sale)
                return (
                  <li key={i} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate font-semibold">{r.label}</span>
                    <span className={`tabular-nums ${save ? 'text-ink/50 line-through' : 'text-ink'}`}>{r.base > 0 ? formatPrice(r.base) : '—'}</span>
                    <span className="text-right">
                      <b className="tabular-nums text-brand-dark">{r.base > 0 ? formatPrice(sale) : '—'}</b>
                      {save > 0 && <span className="block text-[11px] font-semibold text-wood-dark">Save {formatPrice(save)} ({Math.round((save / r.base) * 100)}%)</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
          <p className="text-xs text-ink/70">Customers see the sale price with the MRP crossed out. Cart and WhatsApp orders use the sale price.</p>
        </div>
      )}
    </section>
  )
}

export default function ProductForm({ open, product, products = [], onClose, onSaved }) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(0)
  const uploaded = useRef([]) // urls uploaded in this session
  const fileRef = useRef(null)
  const editing = Boolean(product)

  useEffect(() => {
    if (!open) return
    setForm(product ? fromProduct(product) : blank())
    setErrors({})
    setBusy(false)
    uploaded.current = []
  }, [open, product?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setRow = (key, i, patch) => setForm((f) => ({ ...f, [key]: f[key].map((r, j) => (j === i ? { ...r, ...patch } : r)) }))
  const delRow = (key, i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) }))
  const err = (k) => errors[k]
  const inv = (k) => (errors[k] ? 'true' : undefined)

  const close = async () => {
    if (busy) return
    const orphans = uploaded.current
    uploaded.current = []
    onClose()
    if (orphans.length) await removeImages(orphans)
  }

  const pickFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (fileRef.current) fileRef.current.value = ''
    if (!files.length) return
    const room = MAX_IMAGES - form.images.length
    if (room <= 0) return toast.error(`Max ${MAX_IMAGES} images per product`)
    const batch = files.slice(0, room)
    if (files.length > room) toast.info(`Only ${room} more image${room > 1 ? 's' : ''} fit; extra files skipped`)
    setUploading((n) => n + batch.length)
    const urls = []
    for (const f of batch) {
      try {
        const url = await uploadProductImage(f)
        uploaded.current.push(url)
        urls.push(url)
      } catch (e) {
        toast.error(e.message)
      } finally {
        setUploading((n) => n - 1)
      }
    }
    if (urls.length) setForm((f) => ({ ...f, images: [...f.images, ...urls].slice(0, MAX_IMAGES) }))
  }

  const moveImage = (i, d) =>
    setForm((f) => {
      const a = f.images.slice()
      const j = i + d
      if (j < 0 || j >= a.length) return f
      ;[a[i], a[j]] = [a[j], a[i]]
      return { ...f, images: a }
    })

  const submit = async (e) => {
    e?.preventDefault()
    if (busy || uploading) return
    const res = validateProduct(form)
    if (!res.ok) {
      setErrors(res.errors)
      toast.error('Please fix the highlighted fields')
      focusFirstError()
      return
    }
    setErrors({})
    setBusy(true)
    try {
      // Older databases (step-12.sql not run yet) have no discount columns: only send them when needed
      const payload = { ...res.data }
      if (payload.discount_type == null && !(product && 'discount_type' in product)) {
        delete payload.discount_type
        delete payload.discount_value
      }
      const saved = await saveProduct(product?.id, payload)
      // Files that are no longer used (removed in the editor, or uploaded then removed)
      const gone = [...(product?.images || []), ...uploaded.current].filter((u) => !res.data.images.includes(u))
      uploaded.current = []
      await removeImages(unreferenced([...new Set(gone)], products, product?.id))
      toast.success(editing ? 'Product updated' : 'Product added')
      onSaved?.(saved)
      onClose()
    } catch (e2) {
      toast.error(e2.message)
    } finally {
      setBusy(false)
    }
  }

  const hasVariants = form.variants.some((v) => v.label.trim() || String(v.price).trim())

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      wide
      title={editing ? 'Edit product' : 'Add product'}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={close} disabled={busy}>Cancel</button>
          <button type="submit" form="product-form" className={btnPrimary} disabled={busy || uploading > 0}>
            {busy ? 'Saving…' : uploading ? 'Uploading…' : editing ? 'Save changes' : 'Add product'}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} noValidate className="space-y-4 pt-1">
        <fieldset>
          <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-ink/70">Category</legend>
          <div className="grid grid-cols-4 gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={form.category === c.value}
                onClick={() => set({ category: c.value })}
                className={`min-h-tap rounded-xl px-1 text-sm font-semibold ${form.category === c.value ? 'bg-ink text-white' : 'bg-white text-ink/70 shadow-soft'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>

        <Field label="Name" htmlFor="pf-name" error={err('name')}>
          <input id="pf-name" className={inputCls} value={form.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={inv('name')} placeholder="Apple MacBook Air 13 M3" autoComplete="off" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Brand" htmlFor="pf-brand" error={err('brand')}>
            <input id="pf-brand" className={inputCls} value={form.brand} onChange={(e) => set({ brand: e.target.value })} aria-invalid={inv('brand')} placeholder="Apple" autoComplete="off" />
          </Field>
          <Field label="Colorway" htmlFor="pf-color" error={err('colorway')}>
            <input id="pf-color" className={inputCls} value={form.colorway} onChange={(e) => set({ colorway: e.target.value })} aria-invalid={inv('colorway')} placeholder="Midnight" autoComplete="off" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)" htmlFor="pf-price" error={err('price')} hint={hasVariants ? 'Uses the first variant price' : undefined}>
            <input id="pf-price" className={inputCls} inputMode="decimal" value={hasVariants ? String(form.variants[0]?.price ?? '') : form.price} disabled={hasVariants} onChange={(e) => set({ price: e.target.value })} aria-invalid={inv('price')} placeholder="49990" />
          </Field>
          <Field label="Stock" htmlFor="pf-stock" error={err('stock')}>
            <input id="pf-stock" className={inputCls} inputMode="numeric" value={form.stock} onChange={(e) => set({ stock: e.target.value })} aria-invalid={inv('stock')} placeholder="5" />
          </Field>
        </div>

        {form.category === 'accessory' && (
          <Field label="Accessory type" htmlFor="pf-acc" hint="Decides which 3D model is shown in the store">
            <select id="pf-acc" className={inputCls} value={form.accType} onChange={(e) => set({ accType: e.target.value })}>
              {ACCESSORY_TYPES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </Field>
        )}

        <DiscountBox form={form} set={set} err={err} inv={inv} />

        {/* Variants */}
        <section aria-label="Variants">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Variants</h3>
            <button type="button" className="tap text-sm font-semibold text-brand-dark" disabled={form.variants.length >= 8} onClick={() => set({ variants: [...form.variants, { label: '', price: '' }] })}>+ Add variant</button>
          </div>
          {err('variants') && <p className="mb-1 text-xs font-semibold text-red-600">{err('variants')}</p>}
          {form.variants.length === 0 ? (
            <p className="rounded-xl bg-white px-3 py-3 text-sm text-ink/70 shadow-soft">No variants. Add RAM / storage options; each price is the full price for that option.</p>
          ) : (
            <ul className="space-y-2">
              {form.variants.map((v, i) => (
                <li key={i} className="grid grid-cols-[1fr_7rem_auto] items-start gap-2">
                  <div>
                    <input aria-label={`Variant ${i + 1} label`} className={inputCls} value={v.label} onChange={(e) => setRow('variants', i, { label: e.target.value })} aria-invalid={inv(`variants.${i}.label`)} placeholder={VARIANT_HINT[form.category]} />
                    {err(`variants.${i}.label`) && <p className="mt-0.5 text-xs font-semibold text-red-600">{err(`variants.${i}.label`)}</p>}
                  </div>
                  <div>
                    <input aria-label={`Variant ${i + 1} price`} className={inputCls} inputMode="decimal" value={v.price} onChange={(e) => setRow('variants', i, { price: e.target.value })} aria-invalid={inv(`variants.${i}.price`)} placeholder="₹" />
                    {err(`variants.${i}.price`) && <p className="mt-0.5 text-xs font-semibold text-red-600">{err(`variants.${i}.price`)}</p>}
                  </div>
                  <RowBtn aria-label={`Remove variant ${i + 1}`} onClick={() => delRow('variants', i)}>×</RowBtn>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Specs */}
        <section aria-label="Specs">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Specs</h3>
            <button type="button" className="tap text-sm font-semibold text-brand-dark" disabled={form.specs.length >= 20} onClick={() => set({ specs: [...form.specs, { key: '', value: '' }] })}>+ Add spec</button>
          </div>
          {form.specs.length === 0 ? (
            <p className="rounded-xl bg-white px-3 py-3 text-sm text-ink/70 shadow-soft">No specs yet (e.g. Chip, Display, Battery).</p>
          ) : (
            <ul className="space-y-2">
              {form.specs.map((s, i) => (
                <li key={i} className="grid grid-cols-[8rem_1fr_auto] items-start gap-2">
                  <div>
                    <input aria-label={`Spec ${i + 1} name`} className={inputCls} value={s.key} onChange={(e) => setRow('specs', i, { key: e.target.value })} aria-invalid={inv(`specs.${i}.key`)} placeholder="Display" />
                    {err(`specs.${i}.key`) && <p className="mt-0.5 text-xs font-semibold text-red-600">{err(`specs.${i}.key`)}</p>}
                  </div>
                  <div>
                    <input aria-label={`Spec ${i + 1} value`} className={inputCls} value={s.value} onChange={(e) => setRow('specs', i, { value: e.target.value })} aria-invalid={inv(`specs.${i}.value`)} placeholder={'13.6" Liquid Retina'} />
                    {err(`specs.${i}.value`) && <p className="mt-0.5 text-xs font-semibold text-red-600">{err(`specs.${i}.value`)}</p>}
                  </div>
                  <RowBtn aria-label={`Remove spec ${i + 1}`} onClick={() => delRow('specs', i)}>×</RowBtn>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Images */}
        <section aria-label="Images">
          <div className="mb-1 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Images ({form.images.length}/{MAX_IMAGES})</h3>
            <button type="button" className="tap text-sm font-semibold text-brand-dark" disabled={form.images.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>+ Upload</button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => pickFiles(e.target.files)} />
          {form.images.length === 0 && uploading === 0 ? (
            <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-[88px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink/20 bg-white text-sm text-ink/70 active:bg-ink/5">
              Tap to upload photos
              <span className="text-xs text-ink/70">Up to {MAX_IMAGES}, {MAX_IMAGE_MB} MB each. The first is the cover. Without photos the 3D model is used.</span>
            </button>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {form.images.map((url, i) => (
                <li key={url} className="relative aspect-square overflow-hidden rounded-xl bg-white shadow-soft">
                  <img src={url} alt={`Product photo ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded-pill bg-ink px-2 py-0.5 text-[10px] font-bold text-white">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-ink/70 to-transparent p-1">
                    <div className="flex">
                      <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => moveImage(i, -1)} className="h-8 w-8 text-lg font-bold text-white disabled:opacity-30">‹</button>
                      <button type="button" aria-label="Move later" disabled={i === form.images.length - 1} onClick={() => moveImage(i, 1)} className="h-8 w-8 text-lg font-bold text-white disabled:opacity-30">›</button>
                    </div>
                    <button type="button" aria-label="Remove photo" onClick={() => set({ images: form.images.filter((u) => u !== url) })} className="h-8 w-8 text-lg font-bold text-white">×</button>
                  </div>
                </li>
              ))}
              {Array.from({ length: uploading }).map((_, i) => (
                <li key={`up-${i}`} className="grid aspect-square animate-pulse place-items-center rounded-xl bg-beige/60 text-xs font-semibold text-ink/70">Uploading…</li>
              ))}
            </ul>
          )}
          {err('images') && <p className="mt-1 text-xs font-semibold text-red-600">{err('images')}</p>}
        </section>

        {/* Step 15: optional fields for the product page. Empty = hidden in the shop. */}
        <section aria-label="Product page details (optional)" className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink/70">Product page details (optional)</h3>
          <Field label="Description" htmlFor="pf-desc" error={err('description')} hint="Shown on the product page. Leave empty to hide.">
            <textarea id="pf-desc" rows={4} className={inputCls} value={form.description} onChange={(e) => set({ description: e.target.value })} aria-invalid={inv('description')} maxLength={3000} />
          </Field>
          <Field label="Highlights" htmlFor="pf-hl" error={err('highlightsText')} hint="One per line, up to 10.">
            <textarea id="pf-hl" rows={4} className={inputCls} value={form.highlightsText} onChange={(e) => set({ highlightsText: e.target.value })} aria-invalid={inv('highlightsText')} placeholder={'Up to 18 hours battery\nBacklit keyboard'} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Warranty" htmlFor="pf-warranty" error={err('warranty')}>
              <input id="pf-warranty" className={inputCls} value={form.warranty} onChange={(e) => set({ warranty: e.target.value })} aria-invalid={inv('warranty')} placeholder="1 year brand warranty" autoComplete="off" />
            </Field>
            <Field label="Tags" htmlFor="pf-tags" error={err('tagsText')} hint="Comma separated.">
              <input id="pf-tags" className={inputCls} value={form.tagsText} onChange={(e) => set({ tagsText: e.target.value })} aria-invalid={inv('tagsText')} placeholder="student, gaming" autoComplete="off" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Rating (0 to 5)" htmlFor="pf-rating" error={err('rating')} hint="Only enter a real rating.">
              <input id="pf-rating" className={inputCls} inputMode="decimal" value={form.rating} onChange={(e) => set({ rating: e.target.value })} aria-invalid={inv('rating')} placeholder="4.5" autoComplete="off" />
            </Field>
            <Field label="Number of ratings" htmlFor="pf-rcount" error={err('ratingCount')}>
              <input id="pf-rcount" className={inputCls} inputMode="numeric" value={form.ratingCount} onChange={(e) => set({ ratingCount: e.target.value })} aria-invalid={inv('ratingCount')} placeholder="120" autoComplete="off" />
            </Field>
          </div>
        </section>

        <Field label="3D model URL (optional)" htmlFor="pf-model" error={err('model_url')} hint="A .glb file link. Leave empty to use the built-in model.">
          <input id="pf-model" className={inputCls} value={form.model_url} onChange={(e) => set({ model_url: e.target.value })} aria-invalid={inv('model_url')} placeholder="https://…/laptop.glb" autoComplete="off" inputMode="url" />
        </Field>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-1 shadow-soft">
          <label htmlFor="pf-featured" className="py-2 text-sm font-semibold">Featured product</label>
          <Toggle id="pf-featured" checked={form.featured} onChange={(featured) => set({ featured })} label="Featured product" />
        </div>
      </form>
    </Modal>
  )
}
