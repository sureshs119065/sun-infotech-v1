import { lowestSale, priceInfo } from './offers'

/* Classic Shop filtering, sorting and URL state (step 15, phase 1). */

export const TAB_ZONE = { laptops: ['laptop', 'desktop'], mobiles: ['phone'], accessories: ['accessory'] }
export const PAGE_SIZE = 24
export const DISCOUNTS = [10, 20, 30]
export const SORTS = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'discount', label: 'Discount' },
  { id: 'newest', label: 'Newest first' },
]
const CATS = ['laptops', 'mobiles', 'accessories', 'services']
const CAT_WORDS = {
  laptop: 'laptop laptops notebook',
  desktop: 'desktop desktops computer pc',
  phone: 'phone phones mobile mobiles smartphone',
  accessory: 'accessory accessories',
}

export const zoneOf = (p) => Object.entries(TAB_ZONE).find(([, cats]) => cats.includes(p.category))?.[0]
export const visibleProducts = (products, visible) => products.filter((p) => {
  const z = zoneOf(p)
  return !(z && visible[z] === false)
})

const toNum = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0 }
const toList = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : [])

export const FILTER_KEYS = ['q', 'cat', 'sort', 'brand', 'spec', 'min', 'max', 'stock', 'disc', 'feat']

export function parseFilters(sp) {
  const sort = sp.get('sort')
  const cat = sp.get('cat')
  const disc = Number(sp.get('disc'))
  return {
    q: (sp.get('q') || '').trim().slice(0, 80),
    cat: CATS.includes(cat) ? cat : 'all',
    sort: SORTS.some((s) => s.id === sort) ? sort : 'relevance',
    brands: toList(sp.get('brand')),
    specs: toList(sp.get('spec')),
    min: toNum(sp.get('min')),
    max: toNum(sp.get('max')),
    stock: sp.get('stock') === '1',
    disc: DISCOUNTS.includes(disc) ? disc : 0,
    feat: sp.get('feat') === '1',
  }
}

export const filtersToPatch = (f) => ({
  q: f.q || null,
  cat: f.cat === 'all' ? null : f.cat,
  sort: f.sort === 'relevance' ? null : f.sort,
  brand: f.brands,
  spec: f.specs,
  min: f.min || null,
  max: f.max || null,
  stock: f.stock ? '1' : null,
  disc: f.disc || null,
  feat: f.feat ? '1' : null,
})

export const CLEAR_PATCH = Object.fromEntries(FILTER_KEYS.map((k) => [k, null]))

export const hasActive = (f) =>
  Boolean(f.q || f.cat !== 'all' || f.sort !== 'relevance' || f.brands.length || f.specs.length || f.min || f.max || f.stock || f.disc || f.feat)

// number of filter groups set from the Filter sheet (shown on the Filter button)
export const filterCount = (f) =>
  [f.cat !== 'all', f.brands.length > 0, f.specs.length > 0, f.min > 0 || f.max > 0, f.stock, f.disc > 0].filter(Boolean).length

/* ---------- search ---------- */
export const queryWords = (q) => String(q || '').toLowerCase().split(/\s+/).filter(Boolean)

export function matchesWords(p, words) {
  if (!words.length) return true
  const hay = [
    p.name, p.brand, p.colorway, CAT_WORDS[p.category] || p.category,
    Object.values(p.specs || {}).join(' '),
    (p.variants || []).map((v) => v.label).join(' '),
  ].join(' ').toLowerCase()
  return words.every((w) => hay.includes(w))
}

/* ---------- configuration tokens (RAM / storage) from variant labels ---------- */
const TOKEN_RE = /(\d+(?:\.\d+)?)\s*(GB|TB)/gi
export function specTokens(p) {
  const out = new Set()
  for (const v of p.variants || []) {
    for (const m of String(v.label || '').matchAll(TOKEN_RE)) out.add(`${m[1]}${m[2].toUpperCase()}`)
  }
  return out
}
const tokenSize = (t) => parseFloat(t) * (t.endsWith('TB') ? 1024 : 1)

export function priceSpan(p) {
  const bases = (p.variants || []).map((v) => Number(v.price)).filter(Boolean)
  const sales = (bases.length ? bases : [p.price]).map((b) => priceInfo(p, b).sale)
  return { lo: Math.min(...sales), hi: Math.max(...sales) }
}

export function facets(products) {
  const brands = new Map()
  const specs = new Set()
  let min = Infinity
  let max = 0
  for (const p of products) {
    if (p.brand) brands.set(p.brand, (brands.get(p.brand) || 0) + 1)
    specTokens(p).forEach((t) => specs.add(t))
    const { lo, hi } = priceSpan(p)
    if (lo > 0) min = Math.min(min, lo)
    max = Math.max(max, hi)
  }
  return {
    brands: [...brands].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
    specs: [...specs].sort((a, b) => tokenSize(a) - tokenSize(b)),
    minPrice: Number.isFinite(min) ? min : 0,
    maxPrice: max,
  }
}

export function applyFilters(products, f) {
  const words = queryWords(f.q)
  return products.filter((p) => {
    if (f.cat !== 'all' && !(TAB_ZONE[f.cat] || []).includes(p.category)) return false
    if (!matchesWords(p, words)) return false
    if (f.brands.length && !f.brands.includes(p.brand)) return false
    if (f.stock && !(Number(p.stock) > 0)) return false
    if (f.feat && !p.featured) return false
    if (f.disc && lowestSale(p).pct < f.disc) return false
    if (f.min || f.max) {
      const { lo, hi } = priceSpan(p)
      if (f.min && hi < f.min) return false
      if (f.max && lo > f.max) return false
    }
    if (f.specs.length) {
      const t = specTokens(p)
      if (!f.specs.some((s) => t.has(s))) return false
    }
    return true
  })
}

export function sortProducts(list, sort) {
  const out = [...list]
  const price = (p) => lowestSale(p).sale
  switch (sort) {
    case 'price-asc': return out.sort((a, b) => price(a) - price(b))
    case 'price-desc': return out.sort((a, b) => price(b) - price(a))
    case 'discount': return out.sort((a, b) => lowestSale(b).pct - lowestSale(a).pct)
    case 'newest': return out.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    default: return out.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)) // stable: featured first
  }
}
