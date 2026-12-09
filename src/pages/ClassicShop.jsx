import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { readScroll, saveScroll } from '../lib/scrollMemory'
import { useCartStore, selectCartCount } from '../store/cartStore'
import { useUiStore } from '../store/uiStore'
import { ZONE_DEFAULTS } from '../scenes/roomConfig'
import { stockState } from '../lib/format'
import { activeOffers, lowestSale } from '../lib/offers'
import { openWhatsApp } from '../lib/whatsapp'
import { hasWebGL } from '../lib/webgl'
import { toast } from '../store/toastStore'
import { applyFilters, CLEAR_PATCH, facets as buildFacets, filterCount, filtersToPatch, hasActive, PAGE_SIZE, SORTS, sortProducts, visibleProducts } from '../lib/filters'
import useProductFilters from '../hooks/useProductFilters'
import useMedia from '../hooks/useMedia'
import OfferPanel from '../components/OfferPanel'
import CartDrawer from '../components/CartDrawer'
import { useCompareStore } from '../store/compareStore'
import Toaster from '../components/Toaster'
import ClassicNavbar from '../components/classic/ClassicNavbar'
import ClassicHeader from '../components/classic/ClassicHeader'
import CategoryRail from '../components/classic/CategoryRail'
import HeroCarousel from '../components/classic/HeroCarousel'
import ProductRow from '../components/classic/ProductRow'
import TrustStrip from '../components/classic/TrustStrip'
import ProductCard, { CardSkeleton } from '../components/classic/ProductCard'
import SearchOverlay from '../components/classic/SearchOverlay'
import SortSheet from '../components/classic/SortSheet'
import FilterSheet from '../components/classic/FilterSheet'
import ActiveChips from '../components/classic/ActiveChips'
import Breadcrumb from '../components/classic/Breadcrumb'
import FilterSidebar from '../components/classic/FilterSidebar'
import ClassicFooter from '../components/classic/ClassicFooter'
import CompareBar from '../components/classic/CompareBar'
import Icon from '../components/classic/icons'
import { ServiceCard } from '../components/ServicePanel'

/* 2D "Classic Shop": the fallback for devices without WebGL and the "Lite mode" choice.
   Step 15: Amazon / Flipkart style home + listing. Phone: search overlay, category rail, offer carousel, product rows,
   sort / filter sheets, bottom nav. md+: one-row header with search dropdown + category strip, hero with tiles, rows with
   arrows, 3 / 4 / 5 column grid. lg+: sticky filter sidebar, sort dropdown, breadcrumb. URL state, live data, cart and WhatsApp as in 3D. */

// ComparePanel imports a colour helper that pulls in three.js, so it loads only when Compare is opened
const ComparePanel = lazy(() => import('../components/ComparePanel'))
const ROW_MAX = 10
const px = 'px-3 md:px-6'
const GRID = 'grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-5'

export default function ClassicShop({ settings, services = [], products = [], offers = [], loading = false, reason = 'lite' }) {
  const cartCount = useCartStore(selectCartCount)
  const compareOpen = useCompareStore((s) => s.open)
  const openDrawer = useCartStore((s) => s.openDrawer)
  const setLite = useUiStore((s) => s.setLite)
  const can3d = useMemo(hasWebGL, [])
  const { sp, parsed, update } = useProductFilters()
  const location = useLocation()
  const navigate = useNavigate()
  const desktop = useMedia('(min-width: 768px)') // header becomes one row + category strip, no bottom nav
  const wide = useMedia('(min-width: 1024px)') // filter sidebar replaces the bottom sheets
  const saved = useRef(readScroll(location.key)) // list position to restore after Back from a product page

  const [searchOpen, setSearchOpen] = useState(false)
  const [sortOpen, setSortOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [shown, setShown] = useState(() => saved.current?.shown || PAGE_SIZE)
  const shownRef = useRef(shown)
  shownRef.current = shown
  const rootRef = useRef(null)
  const headerRef = useRef(null)
  const resultsRef = useRef(null)
  const firstSig = useRef(true)

  const labels = useMemo(() => ({ ...ZONE_DEFAULTS.labels, ...(settings?.zone_labels || {}) }), [settings?.zone_labels])
  const visible = useMemo(() => ({ ...ZONE_DEFAULTS.visible, ...(settings?.zones_visible || {}) }), [settings?.zones_visible])
  const tabs = useMemo(
    () => [{ id: 'all', label: 'All' }, ...['laptops', 'mobiles', 'accessories', 'services'].filter((z) => visible[z] !== false).map((z) => ({ id: z, label: labels[z] }))],
    [labels, visible]
  )
  const name = settings?.store_name || 'Sun Infotech'
  const liveOffers = useMemo(() => activeOffers(offers), [offers])
  const activeServices = useMemo(
    () => services.filter((s) => s.active !== false).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [services]
  )

  const base = useMemo(() => visibleProducts(products, visible), [products, visible])
  const cat = tabs.some((t) => t.id === parsed.cat) ? parsed.cat : 'all'
  const f = useMemo(() => ({ ...parsed, cat }), [parsed, cat])
  const home = !hasActive(f)
  const facetData = useMemo(() => buildFacets(base), [base])
  const filtered = useMemo(() => sortProducts(applyFilters(base, f), f.sort), [base, f])
  const showProducts = cat !== 'services'
  const showServices = visible.services !== false && (cat === 'services' || home)

  const deals = useMemo(
    () => (home ? base.filter((p) => lowestSale(p).pct >= 10 && stockState(p) !== 'out').sort((a, b) => lowestSale(b).pct - lowestSale(a).pct).slice(0, ROW_MAX) : []),
    [base, home]
  )
  const featured = useMemo(() => (home ? base.filter((p) => p.featured).slice(0, ROW_MAX) : []), [base, home])
  const newest = useMemo(() => (home ? sortProducts(base, 'newest').slice(0, ROW_MAX) : []), [base, home])

  // header height -> --shop-hdr, so the Sort / Filter bar sticks right under it
  useEffect(() => {
    const h = headerRef.current
    const r = rootRef.current
    if (!h || !r) return undefined
    const set = () => r.style.setProperty('--shop-hdr', `${h.offsetHeight}px`)
    set()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(set)
    ro.observe(h)
    return () => ro.disconnect()
  }, [])

  // Back from a product page: same scroll position (waits until the products are on screen)
  useLayoutEffect(() => {
    if (loading || !saved.current) return
    rootRef.current?.scrollTo({ top: saved.current.top })
    saved.current = null
  }, [loading])

  // new search / filter / sort: back to page 1 and scroll to the results
  const sig = `${f.q}|${f.cat}|${f.sort}|${f.brands}|${f.specs}|${f.min}|${f.max}|${f.stock}|${f.disc}|${f.feat}`
  useEffect(() => {
    if (firstSig.current) { firstSig.current = false; return }
    setShown(PAGE_SIZE)
    if (home || !resultsRef.current) rootRef.current?.scrollTo({ top: 0 })
    else resultsRef.current.scrollIntoView({ block: 'start' })
  }, [sig]) // eslint-disable-line react-hooks/exhaustive-deps

  // Product pages are real routes (/product/:id). The list position is saved so Back restores it.
  const openProduct = useCallback((id) => {
    saveScroll(location.key, { top: rootRef.current?.scrollTop || 0, shown: shownRef.current })
    navigate(`/product/${encodeURIComponent(id)}`)
  }, [location.key, navigate])
  const legacyId = sp.get('product') // old shared links /?product=<id>

  const chat = () => {
    const res = openWhatsApp('Hi! I have a question about your store.', settings)
    if (!res.ok) toast.error(res.error)
  }
  const clearAll = () => update(CLEAR_PATCH, true)
  const nFilters = filterCount(f)
  const pageItems = filtered.slice(0, shown)
  const goHome = () => { clearAll(); rootRef.current?.scrollTo({ top: 0 }) }
  const crumbs = [
    { label: 'Home', onClick: goHome },
    ...(cat !== 'all' ? [{ label: tabs.find((t) => t.id === cat)?.label || cat, onClick: f.q || f.brands.length ? () => update({ q: null, brand: null }) : undefined }] : []),
    ...(f.q ? [{ label: `Search: ${f.q}` }] : f.brands.length ? [{ label: f.brands.join(', ') }] : []),
  ]
  if (crumbs.length === 1) crumbs.push({ label: 'All products' })

  if (legacyId) return <Navigate to={`/product/${encodeURIComponent(legacyId)}`} replace />

  return (
    <div ref={rootRef} className="fixed inset-0 overflow-y-auto overscroll-contain bg-shop-bg text-ink" style={{ height: '100dvh' }}>
      <a href="#classic-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-pill focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold">Skip to products</a>

      <ClassicHeader
        headerRef={headerRef}
        name={name}
        settings={settings}
        cartCount={cartCount}
        onOpenCart={openDrawer}
        onOpenSearch={() => setSearchOpen(true)}
        query={f.q}
        can3d={can3d}
        desktop={desktop}
        products={base}
        tabs={tabs}
        activeCat={cat}
        showServices={visible.services !== false}
        servicesLabel={labels.services}
        onServices={() => update({ cat: 'services' })}
        onSubmitSearch={(q) => update({ q })}
        onOpenProduct={openProduct}
        onPickBrand={(b) => update({ brand: b })}
        onPickCat={(id) => update({ cat: id === 'all' ? null : id })}
        onPickBrandIn={(id, b) => update({ cat: id === 'all' ? null : id, brand: b })}
      />

      <main id="classic-main" className="mx-auto w-full max-w-[1400px] pb-2">
        {reason === 'nowebgl' && <p className={`mt-3 rounded-xl bg-amber-50 py-3 text-sm ${px} md:mx-6`} role="status">3D is not supported on this device, so you are seeing the simple shop. Everything works the same.</p>}
        {reason === 'failed' && <p className={`mt-3 rounded-xl bg-amber-50 py-3 text-sm ${px} md:mx-6`} role="status">The 3D view stopped, so the simple shop is showing. Use Settings → 3D store to try again.</p>}

        <CategoryRail tabs={tabs} active={cat} onSelect={(id) => update({ cat: id === 'all' ? null : id })} />

        {home && (
          <>
            <HeroCarousel offers={liveOffers} settings={settings} onChat={chat} showServices={visible.services !== false} onServices={() => update({ cat: 'services' })} onDeals={() => update({ sort: 'discount', disc: 10 })} />
            <TrustStrip settings={settings} />
            {!loading && (
              <>
                <ProductRow title="Top deals" items={deals} onOpen={openProduct} onSeeAll={() => update({ sort: 'discount', disc: 10 })} priority />
                <ProductRow title="Featured" items={featured} onOpen={openProduct} onSeeAll={() => update({ feat: 1 })} />
                <ProductRow title="New arrivals" items={newest} onOpen={openProduct} onSeeAll={() => update({ sort: 'newest' })} />
                {facetData.brands.length > 1 && (
                  <section aria-label="Shop by brand" className="mt-2 bg-white py-3 md:mx-6 md:mt-3 md:rounded-xl">
                    <h2 className="px-3 font-display text-2xl font-extrabold uppercase leading-none md:px-4">Shop by brand</h2>
                    <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-3 pb-1 md:flex-wrap md:overflow-visible md:px-4">
                      {facetData.brands.map((b) => (
                        <li key={b.name} className="shrink-0">
                          <button type="button" onClick={() => update({ brand: b.name })} className="min-h-[44px] rounded-full border border-shop-line bg-shop-bg px-4 text-sm font-semibold hover:border-ink/40 hover:bg-white active:bg-shop-line">{b.name}</button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </>
        )}

        {showProducts && (
          <section aria-label="Products" className="mt-2 md:mx-6 md:mt-4 lg:mx-0">
            <div ref={resultsRef} style={{ scrollMarginTop: 'var(--shop-hdr, 7rem)' }} />
            <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-6">
              {wide && (
                <aside aria-label="Product filters" className="sticky" style={{ top: 'calc(var(--shop-hdr, 7rem) + 16px)', maxHeight: 'calc(100dvh - var(--shop-hdr, 7rem) - 32px)', overflowY: 'auto' }}>
                  <FilterSidebar f={f} tabs={tabs} facets={facetData} active={nFilters > 0 || Boolean(f.q) || f.feat} onClearAll={clearAll} onChange={(d) => update(filtersToPatch({ ...f, ...d }))} />
                </aside>
              )}
              <div className="min-w-0">
                {wide && <Breadcrumb className="-mt-1 mb-1" items={crumbs} />}
                <h2 className={wide ? 'font-display text-3xl font-extrabold uppercase leading-none' : `bg-white pt-3 font-display text-2xl font-extrabold uppercase leading-none ${px}`}>{home ? 'All products' : f.q ? 'Search results' : 'Products'}</h2>

                {wide ? (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-shop-line bg-white px-4 py-1">
                    {!loading ? <p className="text-sm text-ink/70" role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'result' : 'results'}</p> : <span />}
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      Sort by
                      <select value={f.sort} onChange={(e) => update({ sort: e.target.value === 'relevance' ? null : e.target.value })} className="min-h-[44px] rounded-lg border border-ink/15 bg-white px-3 text-sm font-semibold hover:border-ink/30">
                        {SORTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                      </select>
                    </label>
                  </div>
                ) : (
                  <div className="sticky z-20 flex items-stretch border-b border-shop-line bg-white" style={{ top: 'var(--shop-hdr, 7rem)' }}>
                    <button type="button" onClick={() => setSortOpen(true)} className="relative flex min-h-[48px] flex-1 items-center justify-center gap-2 text-sm font-semibold hover:bg-shop-bg active:bg-shop-bg">
                      <Icon name="sort" size={18} /> Sort
                      {f.sort !== 'relevance' && <span className="text-xs font-medium text-ink/70">· {SORTS.find((x) => x.id === f.sort)?.label}</span>}
                    </button>
                    <span className="my-2 w-px bg-shop-line" aria-hidden="true" />
                    <button type="button" onClick={() => setFilterOpen(true)} className="flex min-h-[48px] flex-1 items-center justify-center gap-2 text-sm font-semibold hover:bg-shop-bg active:bg-shop-bg">
                      <Icon name="filter" size={18} /> Filter
                      {nFilters > 0 && <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-brand-dark px-1 text-[11px] font-bold text-white">{nFilters}</span>}
                    </button>
                  </div>
                )}
                <ActiveChips f={f} tabs={tabs} update={update} onClearAll={clearAll} pad={wide ? 'px-0' : 'px-3 md:px-6'} />
                {!wide && !loading && <p className={`pb-2 pt-1 text-xs text-ink/70 ${px}`} role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'result' : 'results'}</p>}

                <div className={wide ? 'mt-2' : px}>
                  {loading ? (
                    <ul className={GRID} role="status" aria-label="Loading products">
                      {Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}
                    </ul>
                  ) : filtered.length === 0 ? (
                    <div className="rounded-xl bg-white p-8 text-center" role="status">
                      <p className="font-bold">{base.length === 0 ? 'No products yet' : 'No products match'}</p>
                      <p className="mt-1 text-sm text-ink/70">{base.length === 0 ? 'The shelves are being stocked. Ask us on WhatsApp.' : 'Try removing a filter or searching for something else.'}</p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {base.length > 0 && <button type="button" onClick={clearAll} className="min-h-[48px] rounded-pill bg-ink px-5 text-sm font-bold text-white hover:bg-ink/90 active:bg-ink/85">Clear filters</button>}
                        <button type="button" onClick={chat} className="min-h-[48px] rounded-pill border border-ink/20 bg-white px-5 text-sm font-semibold hover:bg-ink/5 active:bg-ink/5">Ask on WhatsApp</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <ul className={GRID}>
                        {pageItems.map((p, i) => <ProductCard key={p.id} p={p} onOpen={openProduct} priority={!home && i < 2} />)}
                      </ul>
                      {filtered.length > shown && (
                        <div className="mt-4 text-center">
                          <button type="button" onClick={() => setShown((n) => n + PAGE_SIZE)} className="min-h-[48px] rounded-pill border border-ink/20 bg-white px-6 text-sm font-semibold hover:bg-ink/5 active:bg-ink/5">
                            Show more ({filtered.length - shown} left)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {showServices && (
          <section aria-label={labels.services} className={`mt-6 ${px}`}>
            <h2 className="font-display text-3xl font-extrabold uppercase">{labels.services}</h2>
            <p className="mb-3 text-sm text-ink/70">Pick a service and send the details on WhatsApp.</p>
            {activeServices.length === 0 ? (
              <p className="rounded-xl bg-white p-6 text-center text-sm text-ink/70">No services listed right now.</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {activeServices.map((s) => <ServiceCard key={s.id} service={s} settings={settings} />)}
              </ul>
            )}
          </section>
        )}
      </main>

      <ClassicFooter
        className="mx-auto mt-8 w-full max-w-[1400px] pb-28"
        name={name}
        settings={settings}
        tabs={tabs}
        can3d={can3d}
        onPickCat={(id) => { update({ cat: id === 'all' ? null : id }); rootRef.current?.scrollTo({ top: 0 }) }}
        onOpen3d={() => setLite(false)}
        onChat={chat}
      />

      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={base}
        tabs={tabs}
        settings={settings}
        initial={f.q}
        onSubmit={(q) => update({ q })}
        onOpenProduct={openProduct}
        onPickBrand={(b) => update({ brand: b })}
        onPickCat={(id) => update({ cat: id })}
      />
      <SortSheet open={sortOpen} onClose={() => setSortOpen(false)} value={f.sort} onChange={(s) => update({ sort: s === 'relevance' ? null : s })} />
      <FilterSheet open={filterOpen} onClose={() => setFilterOpen(false)} f={f} tabs={tabs} facets={facetData} base={base} onApply={(d) => update(filtersToPatch({ ...f, ...d }))} />

      <CompareBar />
      {compareOpen && <Suspense fallback={null}><ComparePanel products={products} /></Suspense>}
      <OfferPanel offers={offers} settings={settings} />
      <ClassicNavbar
        tabs={tabs}
        cat={cat}
        home={home}
        cartCount={cartCount}
        settings={settings}
        onHome={goHome}
        onPickCat={(id) => update({ cat: id })}
        onCart={openDrawer}
      />
      <CartDrawer products={products} settings={settings} />
      <Toaster />
    </div>
  )
}
