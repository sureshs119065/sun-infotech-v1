import SettingsMenu from '../SettingsMenu'
import SearchBox from './SearchBox'
import CategoryStrip from './CategoryStrip'
import Icon from './icons'
import ViewSwitch from '../ViewSwitch'

/* Sticky header. Mobile: logo + cart + settings, full-width search bar (opens the search overlay), pick-up strip.
   md and up (desktop = true): ONE row (logo, wide search with suggestion dropdown, Services, Cart, Settings) and
   a category strip with hover panels below it. The announcement line stays last. */
export default function ClassicHeader({
  headerRef, name, settings, cartCount, onOpenCart, onOpenSearch, query, can3d,
  desktop = false, products = [], tabs = [], activeCat = 'all', showServices = true, servicesLabel = 'Services',
  onServices, onSubmitSearch, onOpenProduct, onPickBrand, onPickCat, onPickBrandIn,
}) {
  const pickup = [settings?.address && `Pick up at ${settings.address}`, settings?.hours && `Open ${settings.hours}`].filter(Boolean).join(' · ')
  const cartLabel = cartCount ? `Cart, ${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Cart, empty'
  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-shop-line bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto max-w-[1400px] px-3 pt-2 md:px-6 md:py-2.5">
        <div className="flex items-center justify-between gap-2 md:gap-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 16l7-7 7 7" /></svg>
            </span>
            <h1 className="truncate font-display text-2xl font-extrabold uppercase leading-none tracking-wide">{name}</h1>
          </div>

          {desktop && (
            <div className="mx-auto min-w-0 max-w-3xl flex-1">
              <SearchBox
                products={products}
                tabs={tabs}
                settings={settings}
                initial={query}
                onSubmit={onSubmitSearch}
                onOpenProduct={onOpenProduct}
                onPickBrand={onPickBrand}
                onPickCat={onPickCat}
              />
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1">
            {desktop && showServices && (
              <button type="button" onClick={onServices} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-sm font-semibold hover:bg-ink/5">
                <Icon name="tools" size={20} /> {servicesLabel}
              </button>
            )}
            <button type="button" onClick={onOpenCart} aria-label={cartLabel} className="tap relative h-11 min-w-[44px] gap-2 rounded-full px-2 hover:bg-ink/5 active:bg-ink/5 md:px-3">
              <span className="relative">
                <Icon name="cart" size={22} />
                {cartCount > 0 && <span className="absolute -right-2 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-dark px-1 text-[10px] font-bold leading-none text-white">{cartCount > 99 ? '99+' : cartCount}</span>}
              </span>
              <span className="hidden text-sm font-semibold md:inline" aria-hidden="true">Cart</span>
            </button>
            <ViewSwitch variant="classic" can3d={can3d} />
            <SettingsMenu variant="classic" can3d={can3d} />
          </div>
        </div>

        {!desktop && (
          <>
            <button type="button" onClick={onOpenSearch} aria-label="Search products" className="mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-lg border border-shop-line bg-shop-bg px-3 text-left text-sm text-ink/70 active:bg-shop-line/60">
              <Icon name="search" size={18} />
              <span className={`min-w-0 flex-1 truncate ${query ? 'font-semibold text-ink' : ''}`}>{query || 'Search laptops, phones, accessories'}</span>
            </button>
            {pickup ? (
              <p className="flex items-center gap-1.5 py-1.5 text-xs text-ink/70">
                <Icon name="pin" size={14} className="shrink-0" />
                <span className="min-w-0 truncate">{pickup}</span>
              </p>
            ) : (
              <div className="h-2" />
            )}
          </>
        )}
      </div>

      {desktop && (
        <CategoryStrip
          tabs={tabs}
          active={activeCat}
          products={products}
          onPickCat={onPickCat}
          onPickBrand={onPickBrandIn}
          onOpenProduct={onOpenProduct}
          right={pickup ? (
            <p className="flex min-w-0 max-w-[45%] items-center gap-1.5 text-xs text-ink/70">
              <Icon name="pin" size={14} className="shrink-0" />
              <span className="min-w-0 truncate">{pickup}</span>
            </p>
          ) : null}
        />
      )}

      {settings?.announcement && <p className="bg-ink px-3 py-1.5 text-center text-xs font-semibold text-white" role="note">{settings.announcement}</p>}
    </header>
  )
}
