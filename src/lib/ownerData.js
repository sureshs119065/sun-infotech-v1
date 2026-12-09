import { z } from 'zod'
import { supabase } from './supabase'
import { useAuthStore } from '../store/authStore'
import { MAX_PERCENT, OFFER_KINDS } from './offers'

/* Owner write layer (steps 7C + 7D): Zod validation + Supabase calls for products, services,
   store settings and product images. Every write re-checks the owner session first; the real
   protection is RLS (public.is_owner()) on the database side. */

export const BUCKET = 'product-images'
export const MAX_IMAGE_MB = 5
export const MAX_IMAGES = 10

export const CATEGORIES = [
  { value: 'laptop', label: 'Laptop' },
  { value: 'desktop', label: 'Desktop' },
  { value: 'phone', label: 'Phone' },
  { value: 'accessory', label: 'Accessory' },
]
export const ACCESSORY_TYPES = [
  { value: 'headphones', label: 'Headphones' },
  { value: 'smartwatch', label: 'Smartwatch' },
  { value: 'powerbank', label: 'Power bank' },
]
export const VARIANT_HINT = { laptop: '16GB / 512GB', desktop: '16GB / 512GB', phone: '256GB', accessory: 'Black' }
export const ZONE_KEYS = [
  { key: 'laptops', name: 'Laptops & Desktops' },
  { key: 'mobiles', name: 'Mobiles' },
  { key: 'accessories', name: 'Accessories' },
  { key: 'services', name: 'Repair & Services' },
]

/* ---------------- helpers ---------------- */
function requireOwner() {
  if (!supabase) throw new Error('No backend connected. Add your Supabase keys to .env first.')
  if (!useAuthStore.getState().isOwner) throw new Error('Owner login required.')
}

function fail(error, fallback = 'Something went wrong') {
  if (!error) return new Error(fallback)
  if (error.code === 'PGRST116') return new Error('Not allowed. Log in again as the owner.')
  if (error.code === '42501') return new Error('Not allowed by database rules (RLS).')
  return new Error(error.message || fallback)
}

const zodErrors = (error) => {
  const out = {}
  for (const i of error.issues) {
    const k = i.path.join('.') || '_'
    if (!out[k]) out[k] = i.message
  }
  return out
}

const numField = (label, { int = false, max } = {}) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    (() => {
      let n = z
        .number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
        .finite(`${label} must be a number`)
        .min(0, `${label} can't be negative`)
      if (int) n = n.int(`${label} must be a whole number`)
      if (max != null) n = n.max(max, `${label} is too large`)
      return n
    })()
  )

/* ---------------- products ---------------- */
const productSchema = z
  .object({
    category: z.enum(['laptop', 'desktop', 'phone', 'accessory']),
    brand: z.string().trim().max(60, 'Max 60 characters'),
    name: z.string().trim().min(2, 'Enter the product name').max(120, 'Max 120 characters'),
    colorway: z.string().trim().max(60, 'Max 60 characters'),
    stock: numField('Stock', { int: true, max: 100000 }),
    featured: z.boolean(),
    price: z.union([z.literal(''), numField('Price', { max: 100000000 })]).optional(),
    model_url: z
      .string()
      .trim()
      .max(500, 'Too long')
      .refine((v) => !v || /^https?:\/\//i.test(v) || v.startsWith('/'), 'Must start with https:// or /'),
    accType: z.enum(['headphones', 'smartwatch', 'powerbank']),
    variants: z
      .array(
        z.object({
          label: z.string().trim().min(1, 'Label needed').max(60, 'Max 60 characters'),
          price: numField('Price', { max: 100000000 }),
        })
      )
      .max(8, 'Max 8 variants'),
    specs: z
      .array(
        z.object({
          key: z.string().trim().min(1, 'Name needed').max(40, 'Max 40 characters'),
          value: z.string().trim().min(1, 'Value needed').max(120, 'Max 120 characters'),
        })
      )
      .max(20, 'Max 20 specs'),
    images: z.array(z.string()).max(MAX_IMAGES, `Max ${MAX_IMAGES} images`),
    description: z.string().trim().max(3000, 'Max 3000 characters').optional().default(''),
    highlightsText: z.string().max(2000, 'Too long').optional().default(''),
    tagsText: z.string().max(400, 'Too long').optional().default(''),
    warranty: z.string().trim().max(120, 'Max 120 characters').optional().default(''),
    rating: z.string().trim().optional().default(''),
    ratingCount: z.string().trim().optional().default(''),
    hadExtras: z.boolean().optional().default(false),
    discountType: z.enum(['none', 'percent', 'amount']).default('none'),
    discountValue: z.union([z.literal(''), numField('Discount', { max: 100000000 })]).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.discountType !== 'none') {
      const dv = Number(v.discountValue)
      const bases = v.variants.length ? v.variants.map((x) => x.price) : [Number(v.price)]
      const lowest = Math.min(...bases.filter((n) => Number.isFinite(n)))
      if (v.discountValue === '' || v.discountValue == null || !(dv > 0)) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Enter the discount' })
      } else if (v.discountType === 'percent' && dv > MAX_PERCENT) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: `Max ${MAX_PERCENT}%` })
      } else if (v.discountType === 'amount' && Number.isFinite(lowest) && dv >= lowest) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Must be less than the lowest price' })
      }
    }
    if (!v.variants.length && (v.price === '' || v.price == null)) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'Price is required' })
    }
    if (v.rating !== '') {
      const r = Number(v.rating)
      if (!Number.isFinite(r) || r < 0 || r > 5) ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Between 0 and 5' })
    }
    if (v.ratingCount !== '' && !/^\d{1,7}$/.test(v.ratingCount)) {
      ctx.addIssue({ code: 'custom', path: ['ratingCount'], message: 'Whole number' })
    }
    if (splitLines(v.highlightsText).length > 10) ctx.addIssue({ code: 'custom', path: ['highlightsText'], message: 'Max 10 highlights' })
    if (splitLines(v.highlightsText).some((l) => l.length > 120)) ctx.addIssue({ code: 'custom', path: ['highlightsText'], message: 'Each highlight max 120 characters' })
    if (splitTags(v.tagsText).length > 10) ctx.addIssue({ code: 'custom', path: ['tagsText'], message: 'Max 10 tags' })
    v.specs.forEach((s, i) => {
      if (s.key.toLowerCase() === 'type') {
        ctx.addIssue({ code: 'custom', path: ['specs', i, 'key'], message: '"type" is reserved' })
      }
    })
  })

const splitLines = (t) => String(t || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
const splitTags = (t) => [...new Set(String(t || '').split(',').map((x) => x.trim().toLowerCase().slice(0, 30)).filter(Boolean))]

// form = the editor's string-based state. Blank variant/spec rows are ignored.
export function validateProduct(form) {
  const keep = (arr, a, b) => {
    const idx = []
    ;(arr || []).forEach((r, i) => (String(r[a] ?? '').trim() || String(r[b] ?? '').trim()) && idx.push(i))
    return idx
  }
  const vIdx = keep(form.variants, 'label', 'price')
  const sIdx = keep(form.specs, 'key', 'value')
  const res = productSchema.safeParse({
    ...form,
    variants: vIdx.map((i) => form.variants[i]),
    specs: sIdx.map((i) => form.specs[i]),
  })
  if (!res.success) {
    // map errors on the filtered rows back to the editor's row numbers
    const raw = zodErrors(res.error)
    const errors = {}
    for (const [k, m] of Object.entries(raw)) {
      errors[k.replace(/^(variants|specs)\.(\d+)/, (_, g, n) => `${g}.${(g === 'variants' ? vIdx : sIdx)[Number(n)] ?? n}`)] = m
    }
    return { ok: false, errors }
  }
  const v = res.data
  const specs = {}
  v.specs.forEach((s) => (specs[s.key] = s.value))
  if (v.category === 'accessory') specs.type = v.accType
  // step 15 optional fields: sent only when filled in (or when the product already had some), so saving still
  // works on a database where supabase/step-15.sql has not been run yet.
  const extras = {
    description: v.description || null,
    highlights: splitLines(v.highlightsText),
    rating: v.rating === '' ? null : Math.round(Number(v.rating) * 10) / 10,
    rating_count: v.ratingCount === '' ? null : Number(v.ratingCount),
    warranty: v.warranty || null,
    tags: splitTags(v.tagsText),
  }
  const anyExtra = Object.values(extras).some((x) => (Array.isArray(x) ? x.length : x !== null))
  return {
    ok: true,
    data: {
      category: v.category,
      brand: v.brand,
      name: v.name,
      price: v.variants.length ? v.variants[0].price : Number(v.price),
      colorway: v.colorway,
      specs,
      variants: v.variants.map((x) => ({ label: x.label, price: x.price })),
      images: v.images,
      model_url: v.model_url || null,
      stock: v.stock,
      featured: v.featured,
      discount_type: v.discountType === 'none' ? null : v.discountType,
      discount_value: v.discountType === 'none' ? 0 : Number(v.discountValue),
      ...(anyExtra || v.hadExtras ? extras : {}),
    },
  }
}

export async function saveProduct(id, payload) {
  requireOwner()
  const q = id
    ? supabase.from('products').update(payload).eq('id', id)
    : supabase.from('products').insert(payload)
  const { data, error } = await q.select().single()
  if (error) throw fail(error, 'Could not save the product')
  return data
}

export async function duplicateProduct(p) {
  requireOwner()
  const { id, created_at, ...rest } = p // eslint-disable-line no-unused-vars
  const copy = { ...rest, name: `${p.name} (copy)`, featured: false }
  // empty step-15 fields are left out so duplicating works before step-15.sql is run
  for (const k of ['description', 'highlights', 'rating', 'rating_count', 'warranty', 'tags']) {
    if (copy[k] == null || (Array.isArray(copy[k]) && !copy[k].length)) delete copy[k]
  }
  const { data, error } = await supabase.from('products').insert(copy).select().single()
  if (error) throw fail(error, 'Could not duplicate the product')
  return data
}

export async function deleteProduct(product, allProducts = []) {
  requireOwner()
  const { error } = await supabase.from('products').delete().eq('id', product.id)
  if (error) throw fail(error, 'Could not delete the product')
  // Best-effort cleanup: featured list + image files nobody else uses.
  try {
    const { data: st } = await supabase.from('store_settings').select('featured_product_ids').eq('id', 1).maybeSingle()
    const ids = st?.featured_product_ids || []
    if (ids.includes(product.id)) {
      await supabase.from('store_settings').update({ featured_product_ids: ids.filter((x) => x !== product.id) }).eq('id', 1)
    }
  } catch { /* ignore */ }
  await removeImages(unreferenced(product.images || [], allProducts, product.id))
}

/* ---------------- images ---------------- */
export function storagePathFromUrl(url) {
  const m = String(url || '').match(new RegExp(`/object/public/${BUCKET}/(.+?)(?:\\?.*)?$`))
  return m ? decodeURIComponent(m[1]) : null
}

// urls that no other product still uses (safe to delete from storage)
export function unreferenced(urls, allProducts, exceptId) {
  const used = new Set()
  allProducts.forEach((p) => p.id !== exceptId && (p.images || []).forEach((u) => used.add(u)))
  return urls.filter((u) => !used.has(u))
}

export async function removeImages(urls = []) {
  if (!supabase || !urls.length) return
  requireOwner()
  const paths = urls.map(storagePathFromUrl).filter(Boolean)
  if (!paths.length) return
  try {
    await supabase.storage.from(BUCKET).remove(paths)
  } catch (e) {
    console.warn('[ownerData] image cleanup failed', e?.message || e)
  }
}

const uid = () =>
  globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export async function uploadImage(file, folder = 'products') {
  requireOwner()
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image`)
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) throw new Error(`${file.name} is over ${MAX_IMAGE_MB} MB`)
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg'
  const path = `${folder}/${uid()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  })
  if (error) throw fail(error, `Upload failed for ${file.name}`)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export const uploadProductImage = (file) => uploadImage(file, 'products')
export const uploadOfferImage = (file) => uploadImage(file, 'offers')

/* ---------------- services ---------------- */
const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Enter the service name').max(80, 'Max 80 characters'),
  description: z.string().trim().max(300, 'Max 300 characters'),
  price_from: numField('Price', { max: 10000000 }),
  duration: z.string().trim().max(40, 'Max 40 characters'),
})

export function validateService(form) {
  const res = serviceSchema.safeParse(form)
  return res.success ? { ok: true, data: res.data } : { ok: false, errors: zodErrors(res.error) }
}

export async function saveService(id, payload, sortOrder) {
  requireOwner()
  const q = id
    ? supabase.from('services').update(payload).eq('id', id)
    : supabase.from('services').insert({ ...payload, sort_order: sortOrder, active: true })
  const { data, error } = await q.select().single()
  if (error) throw fail(error, 'Could not save the service')
  return data
}

export async function setServiceActive(id, active) {
  requireOwner()
  const { error } = await supabase.from('services').update({ active }).eq('id', id)
  if (error) throw fail(error, 'Could not update the service')
}

export async function deleteService(id) {
  requireOwner()
  const { error } = await supabase.from('services').delete().eq('id', id)
  if (error) throw fail(error, 'Could not delete the service')
}

// ordered = full list in the NEW order; rewrites sort_order 1..n for rows whose position changed
export async function reorderServices(ordered) {
  requireOwner()
  const jobs = ordered
    .map((s, i) => (s.sort_order === i + 1 ? null : supabase.from('services').update({ sort_order: i + 1 }).eq('id', s.id)))
    .filter(Boolean)
  const results = await Promise.all(jobs)
  const bad = results.find((r) => r.error)
  if (bad) throw fail(bad.error, 'Could not reorder services')
}

/* ---------------- store settings (Home page tab) ---------------- */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const label = z.string().trim().min(1, 'Enter a label').max(28, 'Max 28 characters')

const settingsSchema = z.object({
  store_name: z.string().trim().min(1, 'Enter the store name').max(60, 'Max 60 characters'),
  hero_title: z.string().trim().max(80, 'Max 80 characters'),
  hero_subtitle: z.string().trim().max(160, 'Max 160 characters'),
  announcement: z.string().trim().max(160, 'Max 160 characters'),
  address: z.string().trim().max(200, 'Max 200 characters'),
  hours: z.string().trim().max(100, 'Max 100 characters'),
  phone: z.string().trim().max(30, 'Max 30 characters').regex(/^[+\d\s()-]*$/, 'Digits, spaces, + ( ) - only'),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v === '' || (v.length >= 8 && v.length <= 15), 'Use country code + number, 8 to 15 digits'),
  maps_url: z
    .string()
    .trim()
    .max(500, 'Too long')
    .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), 'Must start with https://'),
  featured_product_ids: z.array(z.string()).max(8, 'Pick up to 8').transform((a) => a.filter((x) => UUID.test(x))),
  zone_labels: z.object({ laptops: label, mobiles: label, accessories: label, services: label }),
  zones_visible: z
    .object({ laptops: z.boolean(), mobiles: z.boolean(), accessories: z.boolean(), services: z.boolean() })
    .refine((z2) => Object.values(z2).some(Boolean), 'Keep at least one zone visible'),
})

export function validateSettings(form) {
  const res = settingsSchema.safeParse(form)
  if (!res.success) {
    const e = zodErrors(res.error)
    // dotted keys like zone_labels.laptops stay as-is; the page reads them directly
    return { ok: false, errors: e }
  }
  return { ok: true, data: res.data }
}

export async function saveSettings(payload) {
  requireOwner()
  const { data, error } = await supabase.from('store_settings').update(payload).eq('id', 1).select().single()
  if (error) throw fail(error, 'Could not save settings')
  return data
}

/* ---------------- offers (step 12): festival + general offers shown on the home page stands ---------------- */
const DATE = /^\d{4}-\d{2}-\d{2}$/
const dateField = z.string().trim().refine((v) => v === '' || DATE.test(v), 'Pick a valid date')

const offerSchema = z
  .object({
    kind: z.enum(OFFER_KINDS.map((k) => k.value)),
    title: z.string().trim().min(2, 'Enter the offer title').max(60, 'Max 60 characters'),
    subtitle: z.string().trim().max(120, 'Max 120 characters'),
    badge: z.string().trim().max(24, 'Max 24 characters'),
    image_url: z.string().trim().max(500, 'Too long'),
    starts_on: dateField,
    ends_on: dateField,
    active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.starts_on && v.ends_on && v.ends_on < v.starts_on) {
      ctx.addIssue({ code: 'custom', path: ['ends_on'], message: 'End date is before the start date' })
    }
  })

export function validateOffer(form) {
  const res = offerSchema.safeParse(form)
  if (!res.success) return { ok: false, errors: zodErrors(res.error) }
  const v = res.data
  return {
    ok: true,
    data: {
      kind: v.kind,
      title: v.title,
      subtitle: v.subtitle,
      badge: v.badge,
      image_url: v.image_url || null,
      starts_on: v.starts_on || null,
      ends_on: v.ends_on || null,
      active: v.active,
    },
  }
}

export async function saveOffer(id, payload, sortOrder = 0) {
  requireOwner()
  const q = id
    ? supabase.from('offers').update(payload).eq('id', id)
    : supabase.from('offers').insert({ ...payload, sort_order: sortOrder })
  const { data, error } = await q.select().single()
  if (error) throw fail(error, 'Could not save the offer. Did you run supabase/step-12.sql?')
  return data
}

export async function setOfferActive(id, active) {
  requireOwner()
  const { error } = await supabase.from('offers').update({ active }).eq('id', id)
  if (error) throw fail(error, 'Could not update the offer')
}

export async function deleteOffer(offer, allOffers = []) {
  requireOwner()
  const { error } = await supabase.from('offers').delete().eq('id', offer.id)
  if (error) throw fail(error, 'Could not delete the offer')
  if (offer.image_url && !allOffers.some((o) => o.id !== offer.id && o.image_url === offer.image_url)) {
    await removeImages([offer.image_url])
  }
}
