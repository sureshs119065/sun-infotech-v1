import { formatPrice } from './format'
import { priceInfo } from './offers'

/* WhatsApp helpers. Nothing is stored: every action opens wa.me/<owner number>?text=... with the
   details prefilled and the owner confirms inside WhatsApp. Number: settings.whatsapp, falling back
   to VITE_OWNER_WHATSAPP (digits only, no "+"). */
export const getWhatsAppNumber = (settings) =>
  String(settings?.whatsapp || import.meta.env.VITE_OWNER_WHATSAPP || '').replace(/\D/g, '')

const siteUrl = () => (typeof window !== 'undefined' ? window.location.origin : '')
const storeName = (settings) => settings?.store_name || 'Sun Infotech'

export const productLink = (id) => `${siteUrl()}/?product=${encodeURIComponent(id)}`

// product: live product row, variant: { label, price } | null
export function buildProductMessage({ product, variant, qty = 1, settings }) {
  const info = priceInfo(product, variant?.price ?? product.price)
  const unit = info.sale
  const lines = [
    `Hi ${storeName(settings)}! I'd like to buy this:`,
    '',
    `Product: ${product.name}`,
    variant?.label ? `Variant: ${variant.label}` : null,
    product.colorway ? `Colorway: ${product.colorway}` : null,
    `Qty: ${qty}`,
    info.on ? `MRP: ${formatPrice(info.mrp)} (you save ${formatPrice(info.save)})` : null,
    `Price: ${formatPrice(unit)}${qty > 1 ? ' each' : ''}`,
    `Total: ${formatPrice(unit * qty)}`,
    `Link: ${productLink(product.id)}`,
    '',
    'Pick up at store.',
  ]
  return lines.filter((l) => l !== null).join('\n')
}

// items: [{ id, name, variantLabel, colorway, unitPrice, qty }]
export function buildCartMessage({ items, settings }) {
  const total = items.reduce((n, i) => n + i.unitPrice * i.qty, 0)
  const rows = items.map((i, n) => {
    const meta = [i.variantLabel, i.colorway].filter(Boolean).join(', ')
    return [
      `${n + 1}. ${i.name}${meta ? ` (${meta})` : ''}`,
      `   Qty ${i.qty} x ${formatPrice(i.unitPrice)} = ${formatPrice(i.unitPrice * i.qty)}`,
      `   ${productLink(i.id)}`,
    ].join('\n')
  })
  return [`Hi ${storeName(settings)}! I'd like to order:`, '', ...rows, '', `Total: ${formatPrice(total)}`, '', 'Pick up at store.'].join('\n')
}

// offer: { title, badge, subtitle }
export function buildOfferMessage({ offer, settings }) {
  const lines = [
    `Hi ${storeName(settings)}! I saw your offer in the store:`,
    '',
    `Offer: ${offer.title}`,
    offer.badge ? `Deal: ${offer.badge}` : null,
    '',
    'Please share the details.',
  ]
  return lines.filter((l) => l !== null).join('\n')
}

// service: { name, price_from, duration }, extra: { device, issue, when } (all optional)
export function buildServiceMessage({ service, device, issue, when, settings }) {
  const lines = [
    `Hi ${storeName(settings)}! I'd like to book a service:`,
    '',
    `Service: ${service.name}`,
    service.price_from ? `Starting from: ${formatPrice(service.price_from)}` : null,
    service.duration ? `Usual time: ${service.duration}` : null,
    device?.trim() ? `Device: ${device.trim()}` : null,
    issue?.trim() ? `Issue: ${issue.trim()}` : null,
    when?.trim() ? `Preferred date/time: ${when.trim()}` : null,
    '',
    'Please confirm availability.',
  ]
  return lines.filter((l) => l !== null).join('\n')
}

export function buildWhatsAppUrl(text, settings) {
  const n = getWhatsAppNumber(settings)
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null
}

/* Opens WhatsApp in a new tab. If the browser blocks the popup, navigates this tab instead.
   Returns { ok, url, error }. */
export function openWhatsApp(text, settings) {
  const url = buildWhatsAppUrl(text, settings)
  if (!url) return { ok: false, url: null, error: 'WhatsApp number is not set' }
  let w = null
  try {
    w = window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    w = null
  }
  if (!w) window.location.href = url
  return { ok: true, url, error: null }
}
