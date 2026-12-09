import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useMedia from '../hooks/useMedia'
import { useUiStore } from '../store/uiStore'
import { hasWebGL } from '../lib/webgl'
import useStoreData from '../hooks/useStoreData'
import { useCartStore, selectCartCount } from '../store/cartStore'
import { MAX_QTY, resolveSelection } from '../store/selectionStore'
import { ZONE_DEFAULTS } from '../scenes/roomConfig'
import { formatPrice, stockState } from '../lib/format'
import { activeOffers, priceInfo } from '../lib/offers'
import { visibleProducts, zoneOf } from '../lib/filters'
import { safeHttpUrl } from '../lib/safeUrl'
import { openWhatsApp } from '../lib/whatsapp'
import { toast } from '../store/toastStore'
import { ProductSEO } from '../components/SEO'
import ProductActions from '../components/ProductActions'
import ProductGallery from '../components/classic/ProductGallery'
import GalleryDesktop from '../components/classic/GalleryDesktop'
import Breadcrumb from '../components/classic/Breadcrumb'
import ClassicFooter from '../components/classic/ClassicFooter'
import ProductRow from '../components/classic/ProductRow'
import Icon from '../components/classic/icons'
import CartDrawer from '../components/CartDrawer'
import Toaster from '../components/Toaster'

/* Step 15: Classic Shop product page (/product/:id). Phone + tablet: single column with the sticky buy bar.
   lg+: 3 columns (sticky gallery with thumbnails + hover zoom | title, price, options, highlights | sticky buy box),
   specs, description, similar products and services run full width below.
   Optional fields (rating, highlights, description, warranty) show only when the owner entered them. */

const card = 'bg-white px-3 py-3 md:rounded-xl md:px-5'
const STOCK = {
  in: ['text-brand-dark', 'In stock'],
  low: ['text-amber-800', null],
  out: ['text-ink/70', 'Out of stock'],
}

function Accordion({ title, children, open = false }) {
  return (
    <details open={open} className="group border-b border-shop-line last:border-0">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <Icon name="chevron" size={16} className="shrink-0 transition-transform group-open:rotate-90" />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  )
}

function Detail({ product, products, settings, offers, goProduct, goList, chat, wide, labels }) {
  const [variantIdx, setVariantIdx] = useState(0)
  const [qty, setQty] = useState(1)
  const sel = resolveSelection(product, { variantIdx, qty })
  const state = stockState(product)
  const out = state === 'out'
  const [stockCls, stockText] = STOCK[state]
  const rating = Number(product.rating)
  const ratingCount = Number(product.rating_count)
  const highlights = Array.isArray(product.highlights) ? product.highlights.filter(Boolean) : []
  const specs = Object.entries(product.specs || {}).filter(([k, v]) => k !== 'type' && v !== '' && v != null)
  const description = typeof product.description === 'string' ? product.description.trim() : ''
  const warranty = typeof product.warranty === 'string' ? product.warranty.trim() : ''
  const liveOffer = useMemo(() => activeOffers(offers)[0], [offers])
  const visible = useMemo(() => ({ ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }), [settings?.zones_visible])
  const maps = safeHttpUrl(settings?.maps_url)
  const zone = zoneOf(product)

  const pool = useMemo(() => visibleProducts(products, visible).filter((p) => p.id !== product.id && stockState(p) !== 'out'), [products, visible, product.id])
  const similar = useMemo(
    () => pool.filter((p) => p.category === product.category).sort((a, b) => Number(b.brand === product.brand) - Number(a.brand === product.brand)).slice(0, 10),
    [pool, product.category, product.brand]
  )
  const accessories = useMemo(
    () => (product.category === 'accessory' ? [] : pool.filter((p) => p.category === 'accessory').slice(0, 10)),
    [pool, product.category]
  )

  const box = wide ? 'rounded-xl border border-shop-line bg-white p-5' : `${card} mt-2`

  const summary = (
    <section className={box} aria-label="Product summary">
      {product.brand && <p className="text-xs font-bold uppercase tracking-wider text-ink/70">{product.brand}</p>}
      <h1 className="mt-0.5 break-words text-lg font-semibold leading-snug lg:text-2xl">{product.name}</h1>
      {rating > 0 && (
        <p className="mt-1.5 flex items-center gap-2 text-sm">
          <span className="rounded-md bg-brand-dark px-1.5 py-0.5 text-xs font-bold text-white">{rating.toFixed(1)} ★</span>
          {ratingCount > 0 && <span className="text-ink/70">{ratingCount} {ratingCount === 1 ? 'rating' : 'ratings'}</span>}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-3xl font-extrabold leading-none tabular-nums">{formatPrice(sel.unit)}</span>
        {sel.onSale && <span className="text-base tabular-nums text-ink/70 line-through">{formatPrice(sel.mrp)}</span>}
        {sel.onSale && <span className="text-base font-bold text-brand-dark">{sel.pct}% off</span>}
      </div>
      {sel.onSale && <p className="mt-1 text-sm font-semibold text-brand-dark">You save {formatPrice(sel.save)}</p>}

      {sel.onSale && (
        <div className="mt-3 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-sm" role="note">
          <p className="font-bold text-brand-dark">Offer price: {sel.pct}% off MRP</p>
          {liveOffer && <p className="text-ink/80">{[liveOffer.title, liveOffer.badge].filter(Boolean).join(' · ')}</p>}
        </div>
      )}

      {!wide && (
        <p className={`mt-3 text-sm font-bold ${stockCls}`} role="status">
          {state === 'low' ? `Only ${product.stock} left` : stockText}
        </p>
      )}
    </section>
  )

  const options = (product.variants?.length > 0 || product.colorway) && (
    <section className={box} aria-label="Options">
      {product.variants?.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-ink/70">RAM / Storage</legend>
          <div className="grid grid-cols-2 gap-2">
            {product.variants.map((v, i) => {
              const on = i === sel.variantIdx
              return (
                <button key={`${v.label}-${i}`} type="button" aria-pressed={on} onClick={() => setVariantIdx(i)} className={`min-h-[52px] rounded-lg border-2 px-3 text-left ${on ? 'border-brand-dark bg-brand/10' : 'border-shop-line bg-white hover:border-ink/30 active:bg-shop-bg'}`}>
                  <span className="block text-sm font-semibold leading-tight">{v.label}</span>
                  <span className="block text-xs tabular-nums text-ink/70">{formatPrice(priceInfo(product, v.price).sale)}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      )}
      {product.colorway && (
        <div className={product.variants?.length ? 'mt-4' : ''}>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink/70">Colour</p>
          <span className="inline-flex min-h-[44px] items-center rounded-lg border-2 border-brand-dark bg-brand/10 px-4 text-sm font-semibold">{product.colorway}</span>
        </div>
      )}
    </section>
  )

  const stepper = (
    <div className="flex items-center justify-between">
      <span className="text-sm font-semibold" id="pp-qty">Quantity</span>
      <div className="flex items-center rounded-lg border border-shop-line" role="group" aria-labelledby="pp-qty">
        <button type="button" aria-label="Decrease quantity" disabled={sel.qty <= 1} onClick={() => setQty(Math.max(1, sel.qty - 1))} className="tap text-xl font-bold hover:bg-shop-bg disabled:opacity-30">−</button>
        <output className="w-9 text-center text-base font-bold tabular-nums" aria-live="polite">{out ? 0 : sel.qty}</output>
        <button type="button" aria-label="Increase quantity" disabled={out || sel.qty >= Math.min(sel.maxQty, MAX_QTY)} onClick={() => setQty(sel.qty + 1)} className="tap text-xl font-bold hover:bg-shop-bg disabled:opacity-30">+</button>
      </div>
    </div>
  )

  const pickup = (
    <>
      <h2 id="pp-pickup" className="flex items-center gap-2 text-sm font-bold"><Icon name="pin" size={18} className="text-brand-dark" /> Pick up at store</h2>
      <p className="mt-1 text-sm text-ink/80">Reserve it here, then confirm on WhatsApp. No payment online.</p>
      {settings?.address && <p className="mt-2 text-sm font-semibold">{settings.address}</p>}
      {settings?.hours && <p className="flex items-center gap-1.5 text-sm text-ink/80"><Icon name="clock" size={14} className="shrink-0" /> Open {settings.hours}</p>}
      {maps && <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-tap items-center text-sm font-bold text-brand-dark underline underline-offset-2 hover:text-ink">Get directions<span className="sr-only"> (opens in a new tab)</span></a>}
    </>
  )

  const highlightsEl = highlights.length > 0 && (
    <section className={box} aria-labelledby="pp-hl">
      <h2 id="pp-hl" className="text-sm font-bold">Highlights</h2>
      <ul className="mt-2 space-y-1.5 text-sm">
        {highlights.map((h) => (
          <li key={h} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand-dark" /><span className="min-w-0 break-words">{h}</span></li>
        ))}
      </ul>
    </section>
  )

  const detailsEl = (specs.length > 0 || warranty || description) && (
    <section className={wide ? 'rounded-xl border border-shop-line bg-white px-5 py-0' : `${card} mt-2 py-0`} aria-label="Details">
      {(specs.length > 0 || warranty) && (
        <Accordion title="Specifications" open>
          <dl className="text-sm">
            {warranty && (
              <div className="flex gap-3 border-b border-shop-line py-2"><dt className="w-28 shrink-0 text-ink/70 lg:w-48">Warranty</dt><dd className="min-w-0 break-words font-semibold">{warranty}</dd></div>
            )}
            {specs.map(([k, v]) => (
              <div key={k} className="flex gap-3 border-b border-shop-line py-2 last:border-0">
                <dt className="w-28 shrink-0 text-ink/70 lg:w-48">{k}</dt>
                <dd className="min-w-0 break-words font-semibold">{String(v)}</dd>
              </div>
            ))}
          </dl>
        </Accordion>
      )}
      {description && (
        <Accordion title="Description" open>
          <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink/80">{description}</p>
        </Accordion>
      )}
    </section>
  )

  const rows = (
    <>
      <ProductRow title="Similar products" items={similar} onOpen={goProduct} onSeeAll={zone ? () => goList({ cat: zone }) : undefined} inset={wide} />
      <ProductRow title="Accessories for this" items={accessories} onOpen={goProduct} onSeeAll={() => goList({ cat: 'accessories' })} inset={wide} />
    </>
  )

  const service = visible.services !== false && (
    <section className={wide ? 'rounded-xl border border-shop-line bg-white p-5' : 'mt-2 bg-white px-3 py-4 md:rounded-xl md:px-5'} aria-labelledby="pp-svc">
      <h2 id="pp-svc" className="font-display text-2xl font-extrabold uppercase leading-none">Repair &amp; setup</h2>
      <p className="mt-1 text-sm text-ink/80">New device setup, data transfer or a repair? Book it with the store.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => goList({ cat: 'services' })} className="min-h-[48px] rounded-lg bg-ink px-5 text-sm font-bold text-white hover:bg-ink/90 active:bg-ink/85">Book a repair</button>
        <button type="button" onClick={chat} className="min-h-[48px] rounded-lg border border-ink/20 bg-white px-5 text-sm font-semibold hover:bg-ink/5 active:bg-ink/5">Ask on WhatsApp</button>
      </div>
    </section>
  )

  if (wide) {
    const crumbs = [
      { label: 'Home', onClick: () => goList({}) },
      ...(zone ? [{ label: labels[zone] || zone, onClick: () => goList({ cat: zone }) }] : []),
      { label: product.name },
    ]
    return (
      <>
        <div className="px-6 pt-3">
          <Breadcrumb items={crumbs} />
          <div className="mt-2 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_340px] items-start gap-6">
            <div className="sticky" style={{ top: 'calc(env(safe-area-inset-top) + 5rem)' }}>
              <GalleryDesktop images={product.images} name={product.name} category={product.category} />
            </div>
            <div className="min-w-0 space-y-3">
              {summary}
              {options}
              {highlightsEl}
            </div>
            <aside aria-label="Buy box" className="sticky space-y-4 rounded-xl border border-shop-line bg-white p-5" style={{ top: 'calc(env(safe-area-inset-top) + 5rem)' }}>
              <div>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-3xl font-extrabold leading-none tabular-nums">{formatPrice(sel.unit)}</span>
                  {sel.onSale && <span className="tabular-nums text-ink/70 line-through">{formatPrice(sel.mrp)}</span>}
                  {sel.onSale && <span className="font-bold text-brand-dark">{sel.pct}% off</span>}
                </div>
                {sel.onSale && <p className="mt-1 text-sm font-semibold text-brand-dark">You save {formatPrice(sel.save)}</p>}
              </div>
              <p className={`text-base font-bold ${stockCls}`} role="status">{state === 'low' ? `Only ${product.stock} left` : stockText}</p>
              <section aria-labelledby="pp-pickup" className="rounded-lg bg-shop-bg p-3">{pickup}</section>
              {stepper}
              <ProductActions product={product} selection={sel} settings={settings} />
            </aside>
          </div>
        </div>
        <div className="mx-6 mt-3 space-y-3">
          {detailsEl}
        </div>
        <div className="mt-1">{rows}</div>
        <div className="mx-6 mt-3">{service}</div>
      </>
    )
  }

  return (
    <>
      <ProductGallery images={product.images} name={product.name} category={product.category} />
      {summary}
      {options}
      <section className={`${card} mt-2`} aria-label="Quantity">{stepper}</section>
      <section className={`${card} mt-2`} aria-labelledby="pp-pickup">{pickup}</section>
      {highlightsEl}
      {detailsEl}
      {rows}
      {service}

      {/* Sticky buy bar (replaces the bottom navigation on this page) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-shop-line bg-white px-3 pt-2 shadow-[0_-2px_12px_rgba(17,17,17,0.08)]" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.5rem)' }}>
        <div className="mx-auto max-w-2xl">
          <ProductActions product={product} selection={sel} settings={settings} variant="bar" />
        </div>
      </div>
    </>
  )
}

function Skeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-square w-full animate-pulse bg-white" />
      <div className="mt-2 space-y-3 bg-white p-3">
        <div className="h-3 w-1/4 animate-pulse rounded bg-shop-bg" />
        <div className="h-5 w-4/5 animate-pulse rounded bg-shop-bg" />
        <div className="h-8 w-1/2 animate-pulse rounded bg-shop-bg" />
      </div>
    </div>
  )
}

export default function ProductPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { settings, products, offers, loading } = useStoreData()
  const cartCount = useCartStore(selectCartCount)
  const openDrawer = useCartStore((s) => s.openDrawer)
  const rootRef = useRef(null)
  const product = useMemo(() => products.find((p) => p.id === id) || null, [products, id])
  const name = settings?.store_name || 'Sun Infotech'
  const wide = useMedia('(min-width: 1024px)')
  const setLite = useUiStore((s) => s.setLite)
  const can3d = useMemo(hasWebGL, [])
  const labels = useMemo(() => ({ ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }), [settings?.zone_labels])
  const footTabs = useMemo(() => {
    const vis = { ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }
    return [{ id: 'all', label: 'All' }, ...['laptops', 'mobiles', 'accessories', 'services'].filter((z) => vis[z] !== false).map((z) => ({ id: z, label: labels[z] }))]
  }, [labels, settings?.zones_visible])

  useEffect(() => { rootRef.current?.scrollTo({ top: 0 }) }, [id])

  const goBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/', { replace: true })
  }
  const goProduct = (pid) => navigate(`/product/${encodeURIComponent(pid)}`)
  const goList = (params) => navigate(`/?${new URLSearchParams(params).toString()}`)
  const chat = () => {
    const msg = product ? `Hi ${name}! I have a question about ${product.name}.` : `Hi ${name}! I have a question.`
    const res = openWhatsApp(msg, settings)
    if (!res.ok) toast.error(res.error)
  }
  const share = async () => {
    const url = `${window.location.origin}/product/${encodeURIComponent(id)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: product?.name || name, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch (e) {
      if (e?.name !== 'AbortError') toast.error('Could not share. Copy the address from the browser instead.')
    }
  }

  return (
    <div ref={rootRef} className="fixed inset-0 overflow-y-auto overscroll-contain bg-shop-bg text-ink" style={{ height: '100dvh' }}>
      <ProductSEO product={product} settings={settings} />
      <a href="#product-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-pill focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">Skip to product</a>

      <header className="sticky top-0 z-30 border-b border-shop-line bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-1 lg:max-w-[1400px] lg:px-5">
          <button type="button" onClick={goBack} aria-label="Back" className="tap h-11 w-11 rounded-full hover:bg-ink/5 active:bg-ink/5"><Icon name="back" size={22} /></button>
          <Link to="/" className="inline-flex min-h-tap min-w-0 flex-1 items-center truncate px-1 font-display text-xl font-extrabold uppercase tracking-wide">{name}</Link>
          <button type="button" onClick={share} aria-label="Share this product" className="tap h-11 w-11 rounded-full active:bg-ink/5"><Icon name="share" size={20} /></button>
          <button type="button" onClick={openDrawer} aria-label={cartCount ? `Cart, ${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Cart, empty'} className="tap relative h-11 w-11 rounded-full active:bg-ink/5">
            <Icon name="cart" size={22} />
            {cartCount > 0 && <span className="absolute -right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-dark px-1 text-[10px] font-bold leading-none text-white">{cartCount > 99 ? '99+' : cartCount}</span>}
          </button>
        </div>
      </header>

      <main id="product-main" className={`mx-auto w-full ${wide ? 'max-w-[1400px] pb-6' : 'max-w-2xl pb-32 md:pb-28'}`}>
        {loading ? (
          <Skeleton />
        ) : !product ? (
          <div className="m-3 rounded-xl bg-white p-8 text-center" role="status">
            <h1 className="text-lg font-bold">This product is not available</h1>
            <p className="mt-1 text-sm text-ink/70">It may have been removed, or the link is old.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link to="/" replace className="inline-flex min-h-[48px] items-center rounded-pill bg-ink px-5 text-sm font-bold text-white active:bg-ink/85">Browse the shop</Link>
              <button type="button" onClick={chat} className="min-h-[48px] rounded-pill border border-ink/20 bg-white px-5 text-sm font-semibold active:bg-ink/5">Ask on WhatsApp</button>
            </div>
          </div>
        ) : (
          <Detail key={product.id} product={product} products={products} settings={settings} offers={offers} goProduct={goProduct} goList={goList} chat={chat} wide={wide} labels={labels} />
        )}
      </main>

      {wide && (
        <ClassicFooter
          className="mx-auto mt-6 w-full max-w-[1400px] pb-8"
          name={name}
          settings={settings}
          tabs={footTabs}
          can3d={can3d}
          onPickCat={(id) => goList(id === 'all' ? {} : { cat: id })}
          onOpen3d={() => { setLite(false); navigate('/') }}
          onChat={chat}
        />
      )}

      <CartDrawer products={products} settings={settings} />
      <Toaster />
    </div>
  )
}
