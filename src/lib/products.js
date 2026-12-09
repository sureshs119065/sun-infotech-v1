// Normalises a products row (REST or realtime payload) and applies realtime changes to a list.
export const normalizeProduct = (row) => ({
  ...row,
  price: Number(row.price) || 0,
  stock: Number(row.stock) || 0,
  specs: row.specs ?? {},
  variants: row.variants ?? [],
  images: row.images ?? [],
  featured: Boolean(row.featured),
  discount_type: row.discount_type === 'percent' || row.discount_type === 'amount' ? row.discount_type : null,
  discount_value: Number(row.discount_value) || 0,
  // step 15 optional fields (older databases do not have these columns yet)
  description: typeof row.description === 'string' && row.description.trim() ? row.description.trim() : null,
  highlights: Array.isArray(row.highlights) ? row.highlights.filter((x) => typeof x === 'string' && x.trim()) : [],
  rating: Number(row.rating) > 0 ? Number(row.rating) : null,
  rating_count: Number(row.rating_count) > 0 ? Math.floor(Number(row.rating_count)) : null,
  warranty: typeof row.warranty === 'string' && row.warranty.trim() ? row.warranty.trim() : null,
  tags: Array.isArray(row.tags) ? row.tags.filter((x) => typeof x === 'string' && x.trim()) : [],
})

const byCreated = (a, b) => (a.created_at || '').localeCompare(b.created_at || '')

// payload = Supabase postgres_changes payload { eventType, new, old }
export function applyProductChange(list, payload) {
  const { eventType } = payload
  if (eventType === 'DELETE') {
    const id = payload.old?.id
    return id ? list.filter((p) => p.id !== id) : list
  }
  if (!payload.new?.id) return list
  const row = normalizeProduct(payload.new)
  const i = list.findIndex((p) => p.id === row.id)
  if (i === -1) return [...list, row].sort(byCreated) // INSERT (or an UPDATE we missed)
  const next = list.slice()
  next[i] = row
  return next.sort(byCreated)
}
