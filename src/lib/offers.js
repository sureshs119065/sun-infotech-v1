/* Offers + discounts (step 12). Product `price` / variant prices stay the MRP; the owner adds an
   optional discount (percent or flat rupees) and the store shows the sale price everywhere. */

export const MAX_PERCENT = 90
export const DISCOUNT_TYPES = [
  { value: 'none', label: 'No discount' },
  { value: 'percent', label: '% off' },
  { value: 'amount', label: '₹ off' },
]

export const OFFER_KINDS = [
  { value: 'diwali', label: 'Diwali', emoji: '🪔', a: '#F97316', b: '#B45309', glow: '#FBBF24' },
  { value: 'pongal', label: 'Pongal', emoji: '🌾', a: '#16A34A', b: '#CA8A04', glow: '#FDE047' },
  { value: 'new_year', label: 'New Year', emoji: '🎆', a: '#7C3AED', b: '#DB2777', glow: '#F0ABFC' },
  { value: 'general', label: 'General offer', emoji: '🏷️', a: '#16A34A', b: '#0F766E', glow: '#86EFAC' },
]
export const kindOf = (v) => OFFER_KINDS.find((k) => k.value === v) || OFFER_KINDS[3]

/* ---------- discounts ---------- */
export function applyDiscount(base, type, value) {
  const b = Number(base) || 0
  const v = Number(value) || 0
  if (!b || v <= 0 || (type !== 'percent' && type !== 'amount')) return b
  const sale = type === 'percent' ? b - (b * Math.min(v, MAX_PERCENT)) / 100 : b - v
  return sale > 0 ? Math.round(sale) : b
}

export const hasDiscount = (p) =>
  (p?.discount_type === 'percent' || p?.discount_type === 'amount') && Number(p?.discount_value) > 0

// Sale price for a base price (product price or a variant price) of product p
export const salePrice = (p, base = p?.price) =>
  hasDiscount(p) ? applyDiscount(base, p.discount_type, p.discount_value) : Number(base) || 0

// { mrp, sale, save, pct, on }
export function priceInfo(p, base = p?.price) {
  const mrp = Number(base) || 0
  const sale = salePrice(p, mrp)
  const save = Math.max(0, mrp - sale)
  return { mrp, sale, save, pct: mrp ? Math.round((save / mrp) * 100) : 0, on: save > 0 }
}

// Lowest sale price over the variants (or the base price)
export function lowestSale(p) {
  const vs = (p?.variants || []).map((v) => Number(v.price)).filter(Boolean)
  const base = vs.length ? Math.min(...vs) : p?.price
  return priceInfo(p, base)
}

/* ---------- offers ---------- */
export const todayStr = (d = new Date()) => {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

// 'live' | 'scheduled' | 'expired' | 'hidden'
export function offerStatus(o, today = todayStr()) {
  if (o?.active === false) return 'hidden'
  if (o?.starts_on && o.starts_on > today) return 'scheduled'
  if (o?.ends_on && o.ends_on < today) return 'expired'
  return 'live'
}

export const activeOffers = (offers = []) =>
  offers
    .filter((o) => offerStatus(o) === 'live')
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || (a.created_at || '').localeCompare(b.created_at || ''))

const fmtDate = (s) => {
  const d = new Date(`${s}T00:00:00`)
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
export function offerDates(o) {
  if (o?.starts_on && o?.ends_on) return `${fmtDate(o.starts_on)} – ${fmtDate(o.ends_on)}`
  if (o?.ends_on) return `Until ${fmtDate(o.ends_on)}`
  if (o?.starts_on) return `From ${fmtDate(o.starts_on)}`
  return ''
}
