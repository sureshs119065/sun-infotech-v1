import Icon from './icons'

/* Trust strip under the hero: genuine products, warranty, repair turnaround, store hours + map link.
   Text comes from store settings where it exists (hours, address, maps_url). */
export default function TrustStrip({ settings }) {
  const items = [
    { icon: 'check', title: '100% genuine', text: 'Brand-new, sealed products with GST bill' },
    { icon: 'tools', title: 'Warranty support', text: 'Brand warranty plus in-store help' },
    { icon: 'clock', title: 'Fast repairs', text: 'Most repairs done in 1 to 2 hours' },
  ]
  const hours = settings?.hours || 'Mon-Sat 10:00 AM - 8:00 PM'
  const maps = /^https?:\/\//i.test(settings?.maps_url || '') ? settings.maps_url : null
  return (
    <section aria-label="Why shop with us" className="mt-2 bg-white py-3 md:mx-6 md:mt-3 md:rounded-xl">
      <ul className="grid grid-cols-2 gap-2 px-3 md:grid-cols-4 md:gap-3 md:px-4">
        {items.map((it) => (
          <li key={it.title} className="flex items-start gap-2.5 rounded-xl border border-shop-line bg-shop-bg/50 p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand-dark">
              <Icon name={it.icon} size={18} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold leading-tight">{it.title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-ink/70">{it.text}</span>
            </span>
          </li>
        ))}
        <li className="flex items-start gap-2.5 rounded-xl border border-shop-line bg-shop-bg/50 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand-dark">
            <Icon name="pin" size={18} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold leading-tight">Visit the store</span>
            <span className="mt-0.5 block text-xs leading-snug text-ink/70">{hours}</span>
            {maps && (
              <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-[28px] items-center text-xs font-semibold text-brand-dark underline-offset-2 hover:underline">
                Open map<span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </span>
        </li>
      </ul>
    </section>
  )
}
