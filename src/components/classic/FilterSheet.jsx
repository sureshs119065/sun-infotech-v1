import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../owner/ui'
import { applyFilters, DISCOUNTS } from '../../lib/filters'
import { formatPrice } from '../../lib/format'

const pick = (x) => ({ cat: x.cat, brands: x.brands, specs: x.specs, min: x.min, max: x.max, stock: x.stock, disc: x.disc })
const EMPTY = { cat: 'all', brands: [], specs: [], min: 0, max: 0, stock: false, disc: 0 }

function Chip({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${on ? 'border-ink bg-ink text-white' : 'border-shop-line bg-white text-ink active:bg-shop-bg'}`}>
      {children}
    </button>
  )
}

function Group({ title, children }) {
  return (
    <fieldset className="border-b border-shop-line py-3 last:border-0">
      <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-ink/70">{title}</legend>
      {children}
    </fieldset>
  )
}

export default function FilterSheet({ open, onClose, f, tabs, facets, base, onApply }) {
  const [d, setD] = useState(() => pick(f))
  useEffect(() => { if (open) setD(pick(f)) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const count = useMemo(() => (open ? applyFilters(base, { ...f, ...d }).length : 0), [open, base, f, d])
  const set = (patch) => setD((s) => ({ ...s, ...patch }))
  const toggle = (key, val) => set({ [key]: d[key].includes(val) ? d[key].filter((x) => x !== val) : [...d[key], val] })
  const num = (v) => Math.max(0, Math.floor(Number(String(v).replace(/\D/g, ''))) || 0)
  const cats = tabs.filter((t) => t.id !== 'services')

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <button type="button" onClick={() => setD(EMPTY)} className="min-h-tap rounded-pill border border-ink/15 bg-white px-4 text-sm font-semibold active:bg-ink/5">Clear all</button>
          <button type="button" onClick={() => { onApply(d); onClose() }} disabled={count === 0} className="min-h-tap flex-1 rounded-pill bg-brand-dark px-4 text-sm font-bold text-white active:bg-brand-dark/90 disabled:opacity-40">
            {count === 0 ? 'No products' : `Show ${count} product${count > 1 ? 's' : ''}`}
          </button>
        </>
      }
    >
      <Group title="Category">
        <div className="flex flex-wrap gap-2">
          {cats.map((t) => <Chip key={t.id} on={d.cat === t.id} onClick={() => set({ cat: t.id })}><span className={t.id === 'all' ? '' : 'capitalize'}>{t.id === 'all' ? t.label : t.label.toLowerCase()}</span></Chip>)}
        </div>
      </Group>
      {facets.brands.length > 0 && (
        <Group title="Brand">
          <div className="flex flex-wrap gap-2">
            {facets.brands.map((b) => <Chip key={b.name} on={d.brands.includes(b.name)} onClick={() => toggle('brands', b.name)}>{b.name} ({b.count})</Chip>)}
          </div>
        </Group>
      )}
      <Group title="Price">
        <div className="flex items-center gap-2">
          <input aria-label="Minimum price in rupees" inputMode="numeric" placeholder="Min ₹" value={d.min || ''} onChange={(e) => set({ min: num(e.target.value) })} className="min-h-tap w-full rounded-xl border border-ink/15 bg-white px-3 text-base placeholder:text-ink/60 focus:border-brand focus:outline-none" />
          <span aria-hidden="true">–</span>
          <input aria-label="Maximum price in rupees" inputMode="numeric" placeholder="Max ₹" value={d.max || ''} onChange={(e) => set({ max: num(e.target.value) })} className="min-h-tap w-full rounded-xl border border-ink/15 bg-white px-3 text-base placeholder:text-ink/60 focus:border-brand focus:outline-none" />
        </div>
        {facets.maxPrice > 0 && <p className="mt-1.5 text-xs text-ink/70">Prices in the store: {formatPrice(facets.minPrice)} – {formatPrice(facets.maxPrice)}</p>}
      </Group>
      <Group title="Availability">
        <Chip on={d.stock} onClick={() => set({ stock: !d.stock })}>In stock only</Chip>
      </Group>
      <Group title="Discount">
        <div className="flex flex-wrap gap-2">
          <Chip on={d.disc === 0} onClick={() => set({ disc: 0 })}>Any</Chip>
          {DISCOUNTS.map((x) => <Chip key={x} on={d.disc === x} onClick={() => set({ disc: x })}>{x}% or more</Chip>)}
        </div>
      </Group>
      {facets.specs.length > 0 && (
        <Group title="RAM / Storage">
          <div className="flex flex-wrap gap-2">
            {facets.specs.map((s) => <Chip key={s} on={d.specs.includes(s)} onClick={() => toggle('specs', s)}>{s}</Chip>)}
          </div>
        </Group>
      )}
    </Modal>
  )
}
