import { formatPrice } from '../../lib/format'
import Icon from './icons'

// Applied filters as removable chips. update(patch, replace) comes from useProductFilters.
export default function ActiveChips({ f, tabs, update, onClearAll, pad = 'px-3 md:px-6' }) {
  const chips = []
  if (f.q) chips.push({ k: 'q', label: `\u201C${f.q}\u201D`, off: () => update({ q: null }, true) })
  if (f.cat !== 'all') chips.push({ k: 'cat', label: tabs.find((t) => t.id === f.cat)?.label.toLowerCase() || f.cat, off: () => update({ cat: null }, true), cap: true })
  f.brands.forEach((b) => chips.push({ k: `b-${b}`, label: b, off: () => update({ brand: f.brands.filter((x) => x !== b) }, true) }))
  f.specs.forEach((s) => chips.push({ k: `s-${s}`, label: s, off: () => update({ spec: f.specs.filter((x) => x !== s) }, true) }))
  if (f.min || f.max) {
    const label = f.min && f.max ? `${formatPrice(f.min)} – ${formatPrice(f.max)}` : f.max ? `Under ${formatPrice(f.max)}` : `Above ${formatPrice(f.min)}`
    chips.push({ k: 'price', label, off: () => update({ min: null, max: null }, true) })
  }
  if (f.stock) chips.push({ k: 'stock', label: 'In stock', off: () => update({ stock: null }, true) })
  if (f.disc) chips.push({ k: 'disc', label: `${f.disc}%+ off`, off: () => update({ disc: null }, true) })
  if (f.feat) chips.push({ k: 'feat', label: 'Featured', off: () => update({ feat: null }, true) })
  if (!chips.length) return null
  return (
    <ul className={`no-scrollbar flex gap-2 overflow-x-auto py-2 ${pad}`} aria-label="Applied filters">
      {chips.map((c) => (
        <li key={c.k} className="shrink-0">
          <button type="button" onClick={c.off} aria-label={`Remove filter ${c.label}`} className={`relative flex h-9 items-center gap-1 rounded-full border border-shop-line bg-white pl-3 pr-2 text-xs font-semibold hover:border-ink/40 after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] ${c.cap ? 'capitalize' : ''}`}>
            {c.label}
            <Icon name="close" size={14} />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li className="shrink-0">
          <button type="button" onClick={onClearAll} className="relative flex h-9 items-center px-2 text-xs font-bold text-brand-dark after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']">Clear all</button>
        </li>
      )}
    </ul>
  )
}
