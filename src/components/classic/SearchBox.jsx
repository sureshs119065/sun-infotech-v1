import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { formatPrice } from '../../lib/format'
import { lowestSale } from '../../lib/offers'
import { matchesWords, queryWords } from '../../lib/filters'
import { addRecent, clearRecents, getRecents } from '../../lib/recentSearches'
import { openWhatsApp } from '../../lib/whatsapp'
import { toast } from '../../store/toastStore'
import Icon, { categoryIcon } from './icons'

const row = 'flex min-h-[48px] w-full cursor-pointer items-center gap-3 px-4 text-left text-sm'

/* Desktop search (md and up): input with a live suggestion dropdown (combobox). Arrow keys move,
   Enter picks, Esc closes. Same suggestions and recent searches as the mobile full-screen overlay. */
export default function SearchBox({ products, tabs, settings, initial, onSubmit, onOpenProduct, onPickBrand, onPickCat }) {
  const uid = useId()
  const [text, setText] = useState(initial || '')
  const [term, setTerm] = useState(initial || '')
  const [open, setOpen] = useState(false)
  const [recents, setRecents] = useState([])
  const [active, setActive] = useState(-1)
  const wrap = useRef(null)
  const input = useRef(null)

  useEffect(() => { setText(initial || ''); setTerm(initial || '') }, [initial])
  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 200)
    return () => clearTimeout(t)
  }, [text])
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const t = term.trim()
  const words = useMemo(() => queryWords(t), [t])
  const matches = useMemo(() => (t ? products.filter((p) => matchesWords(p, words)) : []), [products, t, words])
  const lower = t.toLowerCase()
  const brands = useMemo(() => (t ? [...new Set(products.map((p) => p.brand).filter((b) => b && b.toLowerCase().includes(lower)))].slice(0, 3) : []), [products, t, lower])
  const cats = t ? tabs.filter((x) => x.id !== 'all' && x.id !== 'services' && x.label.toLowerCase().includes(lower)) : []
  const none = Boolean(t) && !matches.length && !brands.length && !cats.length

  const close = () => { setOpen(false); setActive(-1) }
  const submit = (value) => {
    const v = String(value ?? text).trim()
    if (v) addRecent(v)
    if (v || initial) onSubmit(v)
    close()
    input.current?.blur()
  }
  const ask = () => {
    const res = openWhatsApp(`Hi! Do you have "${t}" in stock?`, settings)
    if (!res.ok) toast.error(res.error)
    close()
  }

  const options = useMemo(() => {
    if (!t) return recents.map((r) => ({ key: `r-${r}`, kind: 'recent', label: r, run: () => submit(r) }))
    if (none) return []
    return [
      { key: 'q', kind: 'search', label: t, count: matches.length, run: () => submit(t) },
      ...cats.map((c) => ({ key: `c-${c.id}`, kind: 'cat', label: c.label.toLowerCase(), run: () => { onPickCat(c.id); close() } })),
      ...brands.map((b) => ({ key: `b-${b}`, kind: 'brand', label: b, run: () => { onPickBrand(b); close() } })),
      ...matches.slice(0, 6).map((p) => ({ key: `p-${p.id}`, kind: 'product', p, label: p.name, run: () => { onOpenProduct(p.id); close() } })),
    ]
  }, [t, none, recents, matches, cats, brands]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setActive(-1) }, [t])

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!options.length) return
      e.preventDefault()
      if (!open) { setRecents(getRecents()); setOpen(true); return }
      const d = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => (i + d + options.length + (i < 0 && d < 0 ? 1 : 0)) % options.length)
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      close()
    }
  }

  const showPanel = open && (options.length > 0 || none)
  const icon = { recent: 'clock', search: 'search', cat: 'grid', brand: 'tools' }

  return (
    <div ref={wrap} className="relative">
      <form
        role="search"
        onSubmit={(e) => { e.preventDefault(); if (active >= 0 && options[active]) options[active].run(); else submit(text) }}
      >
        <div className="flex min-h-[44px] items-center gap-2 rounded-lg border border-shop-line bg-shop-bg px-3 focus-within:border-ink focus-within:bg-white focus-within:ring-2 focus-within:ring-ink">
          <Icon name="search" size={18} className="shrink-0 text-ink/70" />
          <input
            ref={input}
            type="search"
            role="combobox"
            aria-label="Search products"
            aria-expanded={showPanel}
            aria-controls={`${uid}-list`}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${uid}-o${active}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Search laptops, phones, accessories"
            value={text}
            onChange={(e) => { setText(e.target.value); setOpen(true) }}
            onFocus={() => { setRecents(getRecents()); setOpen(true) }}
            onKeyDown={onKeyDown}
            className="min-h-[42px] min-w-0 flex-1 bg-transparent text-base placeholder:text-ink/60 focus:!outline-none focus-visible:!shadow-none focus-visible:!outline-none"
          />
          {text && (
            <button type="button" onClick={() => { setText(''); setTerm(''); input.current?.focus() }} aria-label="Clear search text" className="tap h-9 w-9 shrink-0 rounded-full hover:bg-ink/10">
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      </form>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-shop-line bg-white shadow-soft">
          {!t && recents.length > 0 && (
            <div className="flex items-center justify-between px-4 pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-ink/70">Recent searches</p>
              <button type="button" onClick={() => { setRecents(clearRecents()); setActive(-1) }} className="min-h-tap px-1 text-sm font-semibold text-brand-dark hover:underline">Clear</button>
            </div>
          )}
          {none ? (
            <div className="px-6 py-6 text-center" role="status">
              <p className="font-bold">No results for &ldquo;{t}&rdquo;</p>
              <p className="mt-1 text-sm text-ink/70">Check the spelling, or ask us. We can often get it for you.</p>
              <button type="button" onClick={ask} className="mt-3 min-h-[44px] rounded-pill bg-brand-dark px-5 text-sm font-bold text-white hover:bg-brand-dark/90">Ask on WhatsApp</button>
            </div>
          ) : (
            <ul id={`${uid}-list`} role="listbox" aria-label="Search suggestions" className="max-h-[70dvh] overflow-y-auto py-1">
              {options.map((o, i) => (
                <li
                  key={o.key}
                  id={`${uid}-o${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={o.run}
                  className={`${row} ${i === active ? 'bg-shop-bg' : ''}`}
                >
                  {o.kind === 'product' ? (
                    <>
                      <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-shop-bg text-ink/40">
                        {o.p.images?.[0] ? <img src={o.p.images[0]} alt="" width="40" height="40" loading="lazy" className="h-full w-full object-contain" /> : <Icon name={categoryIcon(o.p.category)} size={20} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{o.p.name}</span>
                        <span className="block truncate text-xs text-ink/70">{o.p.brand} · {formatPrice(lowestSale(o.p).sale)}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <Icon name={icon[o.kind]} size={18} className="shrink-0 text-ink/70" />
                      <span className="min-w-0 flex-1 truncate">
                        {o.kind === 'search' && <>Search for <b>{o.label}</b>{o.count ? ` (${o.count})` : ''}</>}
                        {o.kind === 'cat' && <>in <b className="capitalize">{o.label}</b></>}
                        {o.kind === 'brand' && <>All <b>{o.label}</b> products</>}
                        {o.kind === 'recent' && o.label}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
