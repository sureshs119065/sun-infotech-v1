import { useEffect, useState } from 'react'
import { DISCOUNTS } from '../../lib/filters'
import { formatPrice } from '../../lib/format'

const num = (v) => Math.max(0, Math.floor(Number(String(v).replace(/\D/g, ''))) || 0)
const input = 'min-h-[44px] w-full rounded-lg border border-ink/15 bg-white px-3 text-base placeholder:text-ink/60 hover:border-ink/30 focus:border-brand'

function Group({ title, children }) {
  return (
    <fieldset className="border-b border-shop-line py-3 last:border-0">
      <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-ink/70">{title}</legend>
      {children}
    </fieldset>
  )
}

function Check({ type = 'checkbox', name, checked, onChange, children, count }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md px-1 text-sm hover:bg-shop-bg">
      <input type={type} name={name} checked={checked} onChange={onChange} className="h-4 w-4 shrink-0 accent-brand-dark" />
      <span className={`min-w-0 flex-1 break-words ${type === 'radio' && name === 'cat' ? 'capitalize' : ''}`}>{children}</span>
      {count != null && <span className="text-xs tabular-nums text-ink/70">{count}</span>}
    </label>
  )
}

/* Desktop filter sidebar (lg and up, 260px, sticky). Every change applies at once and goes to the URL.
   Price applies on Enter, on the Apply button or when the field loses focus. */
export default function FilterSidebar({ f, tabs, facets, onChange, onClearAll, active }) {
  const [lo, setLo] = useState(f.min || '')
  const [hi, setHi] = useState(f.max || '')
  useEffect(() => { setLo(f.min || ''); setHi(f.max || '') }, [f.min, f.max])
  const toggle = (key, val) => onChange({ [key]: f[key].includes(val) ? f[key].filter((x) => x !== val) : [...f[key], val] })
  const applyPrice = () => { const a = num(lo); const b = num(hi); if (a !== f.min || b !== f.max) onChange({ min: a, max: b }) }
  const cats = tabs.filter((t) => t.id !== 'services')

  return (
    <form
      aria-label="Filters"
      onSubmit={(e) => { e.preventDefault(); applyPrice() }}
      className="rounded-xl border border-shop-line bg-white px-4 py-2"
    >
      <div className="flex items-center justify-between py-1">
        <h2 className="font-display text-xl font-extrabold uppercase leading-none">Filters</h2>
        {active && <button type="button" onClick={onClearAll} className="min-h-tap px-1 text-sm font-bold text-brand-dark hover:underline">Clear all</button>}
      </div>
      <Group title="Category">
        {cats.map((t) => <Check key={t.id} type="radio" name="cat" checked={f.cat === t.id} onChange={() => onChange({ cat: t.id })}>{t.id === 'all' ? t.label : t.label.toLowerCase()}</Check>)}
      </Group>
      {facets.brands.length > 0 && (
        <Group title="Brand">
          <div className="max-h-[280px] overflow-y-auto pr-1">
            {facets.brands.map((b) => <Check key={b.name} checked={f.brands.includes(b.name)} onChange={() => toggle('brands', b.name)} count={b.count}>{b.name}</Check>)}
          </div>
        </Group>
      )}
      <Group title="Price">
        <div className="flex items-center gap-2">
          <input aria-label="Minimum price in rupees" inputMode="numeric" placeholder="Min ₹" value={lo} onChange={(e) => setLo(num(e.target.value) || '')} onBlur={applyPrice} className={input} />
          <span aria-hidden="true">–</span>
          <input aria-label="Maximum price in rupees" inputMode="numeric" placeholder="Max ₹" value={hi} onChange={(e) => setHi(num(e.target.value) || '')} onBlur={applyPrice} className={input} />
        </div>
        <button type="submit" className="mt-2 min-h-[44px] w-full rounded-lg border border-ink/20 text-sm font-semibold hover:bg-shop-bg">Apply price</button>
        {facets.maxPrice > 0 && <p className="mt-1.5 text-xs text-ink/70">In the store: {formatPrice(facets.minPrice)} – {formatPrice(facets.maxPrice)}</p>}
      </Group>
      <Group title="Availability">
        <Check checked={f.stock} onChange={() => onChange({ stock: !f.stock })}>In stock only</Check>
      </Group>
      <Group title="Discount">
        <Check type="radio" name="disc" checked={f.disc === 0} onChange={() => onChange({ disc: 0 })}>Any</Check>
        {DISCOUNTS.map((x) => <Check key={x} type="radio" name="disc" checked={f.disc === x} onChange={() => onChange({ disc: x })}>{x}% or more</Check>)}
      </Group>
      {facets.specs.length > 0 && (
        <Group title="RAM / Storage">
          {facets.specs.map((s) => <Check key={s} checked={f.specs.includes(s)} onChange={() => toggle('specs', s)}>{s}</Check>)}
        </Group>
      )}
    </form>
  )
}
