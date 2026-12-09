import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { safeHttpUrl } from '../lib/safeUrl'
import { formatPrice, stockState } from '../lib/format'
import { lowestSale } from '../lib/offers'

/* 8C: SEO. Title/description/Open Graph/JSON-LD follow store settings; owner and unknown pages are noindex. */
function setMeta(selector, attr, value) {
  let el = document.head.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    const m = selector.match(/\[(name|property)="(.+?)"\]/)
    if (m) el.setAttribute(m[1], m[2])
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

// Mounted once in App: owner, dev and unknown pages are noindex, the shop is indexable.
export function RobotsMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const open = pathname === '/' || pathname.startsWith('/product/')
    setMeta('meta[name="robots"]', 'content', open ? 'index, follow' : 'noindex, nofollow')
  }, [pathname])
  return null
}

// Mounted in Home: title, description, Open Graph and JSON-LD follow the live store settings.
export default function SEO({ settings }) {
  const { pathname } = useLocation()
  const priv = pathname.startsWith('/owner') || pathname.startsWith('/dev')

  useEffect(() => {
    const name = settings?.store_name || 'Sun Infotech'
    const desc =
      settings?.hero_subtitle ||
      'Explore laptops, phones, accessories and repair services in 3D. Order on WhatsApp.'
    if (!priv) {
      document.title = `${name} Virtual Store`
      setMeta('meta[name="description"]', 'content', desc)
      setMeta('meta[property="og:title"]', 'content', `${name} Virtual Store`)
      setMeta('meta[property="og:description"]', 'content', desc)
      setMeta('meta[name="twitter:title"]', 'content', `${name} Virtual Store`)
      setMeta('meta[name="twitter:description"]', 'content', desc)
    }
  }, [settings?.store_name, settings?.hero_subtitle, priv])

  useEffect(() => {
    const id = 'ld-store'
    document.getElementById(id)?.remove()
    if (priv || pathname !== '/') return
    const tel = String(settings?.phone || '').replace(/[^\d+]/g, '')
    const data = {
      '@context': 'https://schema.org',
      '@type': 'ElectronicsStore',
      name: settings?.store_name || 'Sun Infotech',
      url: window.location.origin,
      ...(settings?.address ? { address: settings.address } : {}),
      ...(tel ? { telephone: tel } : {}),
      ...(settings?.hours ? { openingHours: settings.hours } : {}),
      ...(safeHttpUrl(settings?.maps_url) ? { hasMap: safeHttpUrl(settings.maps_url) } : {}),
    }
    const s = document.createElement('script')
    s.id = id
    s.type = 'application/ld+json'
    s.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
    document.head.appendChild(s)
    return () => s.remove()
  }, [settings?.store_name, settings?.address, settings?.phone, settings?.hours, settings?.maps_url, priv, pathname])

  return null
}

/* Step 15: product page. Title, description, Open Graph and JSON-LD Product (price + availability only,
   never a rating the owner did not enter). Everything is restored when the page closes. */
const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t)

export function ProductSEO({ product, settings }) {
  useEffect(() => {
    if (!product) return undefined
    const store = settings?.store_name || 'Sun Infotech'
    const info = lowestSale(product)
    const images = (product.images || []).map(safeHttpUrl).filter(Boolean)
    const title = `${product.name} | ${store}`
    const desc = product.description
      ? clip(String(product.description).replace(/\s+/g, ' ').trim(), 155)
      : `${[product.brand, product.name].filter(Boolean).join(' ')} at ${store} from ${formatPrice(info.sale)}. Pick up at store, order on WhatsApp.`
    const targets = [
      ['meta[name="description"]', desc],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', desc],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', desc],
      ...(images[0] ? [['meta[property="og:image"]', images[0]]] : []),
    ]
    const prevTitle = document.title
    const prev = targets.map(([sel]) => {
      const el = document.head.querySelector(sel)
      return el ? el.getAttribute('content') : null
    })
    document.title = title
    targets.forEach(([sel, v]) => setMeta(sel, 'content', v))

    const data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.id,
      ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
      ...(images.length ? { image: images } : {}),
      ...(product.description ? { description: clip(String(product.description), 500) } : {}),
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: info.sale,
        availability: stockState(product) === 'out' ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
        url: `${window.location.origin}/product/${encodeURIComponent(product.id)}`,
      },
    }
    document.getElementById('ld-product')?.remove()
    const s = document.createElement('script')
    s.id = 'ld-product'
    s.type = 'application/ld+json'
    s.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
    document.head.appendChild(s)

    return () => {
      s.remove()
      document.title = prevTitle
      targets.forEach(([sel], i) => {
        const el = document.head.querySelector(sel)
        if (!el) return
        if (prev[i] === null) el.remove()
        else el.setAttribute('content', prev[i])
      })
    }
  }, [product, settings?.store_name])
  return null
}
