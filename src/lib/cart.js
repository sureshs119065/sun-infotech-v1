import { MAX_LINE_QTY } from '../store/cartStore'
import { priceInfo } from './offers'

/* Match stored cart items with the LIVE products (price, stock, deleted items).
   status: 'ok' | 'out' (stock 0) | 'gone' (product deleted). `live` is false while products are
   still loading, so items are never flagged as gone by mistake. */
export function resolveCart(items, products) {
  const live = Array.isArray(products) && products.length > 0
  const lines = items.map((i) => {
    if (!live) return { ...i, unit: i.unitPrice, mrp: i.unitPrice, max: MAX_LINE_QTY, status: 'ok', total: i.unitPrice * i.qty }
    const p = products.find((x) => x.id === i.id)
    if (!p) return { ...i, unit: i.unitPrice, mrp: i.unitPrice, max: 0, status: 'gone', total: 0 }
    const v = (p.variants || []).find((x) => x.label === (i.variantLabel || ''))
    const info = priceInfo(p, v?.price ?? p.price ?? i.unitPrice)
    const unit = info.sale || 0
    const mrp = Math.max(info.mrp, unit)
    const max = Math.max(0, Math.min(Number(p.stock) || 0, MAX_LINE_QTY))
    const qty = Math.min(i.qty, max)
    const status = max === 0 ? 'out' : 'ok'
    return { ...i, name: p.name || i.name, colorway: p.colorway ?? i.colorway, unit, max, mrp, qty: status === 'ok' ? qty : i.qty, status, total: status === 'ok' ? unit * qty : 0, trimmed: status === 'ok' && qty < i.qty }
  })
  const orderable = lines.filter((l) => l.status === 'ok')
  const subtotal = orderable.reduce((n, l) => n + l.total, 0)
  const mrpTotal = orderable.reduce((n, l) => n + l.mrp * l.qty, 0)
  return {
    lines,
    orderable,
    blocked: lines.filter((l) => l.status !== 'ok'),
    subtotal,
    mrpTotal,
    discount: Math.max(0, mrpTotal - subtotal),
    itemCount: orderable.reduce((n, l) => n + l.qty, 0),
    trimmed: lines.filter((l) => l.trimmed),
  }
}
