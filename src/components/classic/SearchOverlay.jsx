import { useEffect, useMemo, useRef, useState } from 'react'
import { formatPrice } from '../../lib/format'
import { lowestSale } from '../../lib/offers'
import { matchesWords, queryWords } from '../../lib/filters'
import { addRecent, clearRecents, getRecents } from '../../lib/recentSearches'
import { openWhatsApp } from '../../lib/whatsapp'
import { toast } from '../../store/toastStore'
import Icon, { categoryIcon } from './icons'

const row = 'flex min-h-[52px] w-full items-center gap-3 border-b border-shop-line px-4 text-left text-sm active:bg-shop-bg'

/* Full-screen search: recent searches, live suggestions (products, brands, categories), "no results" with a WhatsApp ask. */
export default function SearchOverlay({ open, onClose, products, tabs, settings, initial, onSubmit, onOpenProduct, onPickBrand, onPickCat }) {
  const [text, setText] = useState(initial || '')
  const [term, setTerm] = useState(initial || '')
  const [recents, setRecents] = useState([])
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    setText(initial || '')
    setTerm(initial || '')
    setRecents(getRecents())
    const t = setTimeout(() => inputRef.current?.focus(), 30)
    return () => clearTimeout(t)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 200)
    return () => clearTimeout(t)
  }, [text])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const t = term.trim()
  const words = useMemo(() => queryWords(t), [t])
  const matches = useMemo(() => (t ? products.filter((p) => matchesWords(p, words)) : []), [products, t, words])
  const items = matches.slice(0, 6)
  const lower = t.toLowerCase()
  const brands = useMemo(() => (t ? [...new Set(products.map((p) => p.brand).filter((b) => b && b.toLowerCase().includes(lower)))].slice(0, 3) : []), [products, t, lower])
  const cats = t ? tabs.filter((x) => x.id !== 'all' && x.id !== 'services' && x.label.toLowerCase().includes(lower)) : []

  const submit = (value) => {
    const v = String(value ?? text).trim()
    if (!v) return onClose()
    addRecent(v)
    onSubmit(v)
    onClose()
  }
  const ask = () => {
    const res = openWhatsApp(`Hi! Do you have "${t}" in stock?`, settings)
    if (!res.ok) toast.error(res.error)
  }

  if (!open) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="Search" className="fixed inset-0 z-[80] flex flex-col bg-white">
      <form role="search" onSubmit={(e) => { e.preventDefault(); submit() }} className="flex items-center gap-1 border-b border-shop-line px-2" style={{ paddingTop: 'max(env(safe-area-inset-top), 0.5rem)', paddingBottom: '0.5rem' }}>
        <button type="button" onClick={onClose} aria-label="Close search" className="tap h-11 w-11 shrink-0 rounded-full active:bg-ink/5"><Icon name="back" size={22} /></button>
        <input ref={inputRef} type="search" enterKeyHint="search" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search laptops, phones, accessories" aria-label="Search products" className="min-h-[44px] min-w-0 flex-1 rounded-lg bg-shop-bg px-3 text-base placeholder:text-ink/60 focus:outline-none" />
        {text && <button type="button" onClick={() => { setText(''); setTerm(''); inputRef.current?.focus() }} aria-label="Clear search text" className="tap h-11 w-11 shrink-0 rounded-full active:bg-ink/5"><Icon name="close" size={20} /></button>}
      </form>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 1rem)' }}>
        {!t ? (
          recents.length > 0 ? (
            <section aria-label="Recent searches">
              <div className="flex items-center justify-between px-4 pt-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink/70">Recent searches</h2>
                <button type="button" onClick={() => setRecents(clearRecents())} className="min-h-tap text-sm font-semibold text-brand-dark">Clear</button>
              </div>
              <ul>{recents.map((r) => <li key={r}><button type="button" onClick={() => submit(r)} className={row}><Icon name="clock" size={18} className="text-ink/70" /><span className="min-w-0 flex-1 truncate">{r}</span></button></li>)}</ul>
            </section>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-ink/70">Type a product, brand or category.</p>
          )
        ) : matches.length === 0 && brands.length === 0 && cats.length === 0 ? (
          <div className="px-6 py-10 text-center" role="status">
            <p className="font-bold">No results for &ldquo;{t}&rdquo;</p>
            <p className="mt-1 text-sm text-ink/70">Check the spelling, or ask us. We can often get it for you.</p>
            <button type="button" onClick={ask} className="mt-4 min-h-[48px] rounded-pill bg-brand-dark px-6 text-sm font-bold text-white active:bg-brand-dark/90">Ask on WhatsApp</button>
          </div>
        ) : (
          <ul>
            <li><button type="button" onClick={() => submit(t)} className={row}><Icon name="search" size={18} className="text-ink/70" /><span className="min-w-0 flex-1 truncate">Search for <b>{t}</b>{matches.length ? ` (${matches.length})` : ''}</span></button></li>
            {cats.map((c) => <li key={c.id}><button type="button" onClick={() => { onPickCat(c.id); onClose() }} className={row}><Icon name="grid" size={18} className="text-ink/70" /><span className="min-w-0 flex-1 truncate">in <b className="capitalize">{c.label.toLowerCase()}</b></span></button></li>)}
            {brands.map((b) => <li key={b}><button type="button" onClick={() => { onPickBrand(b); onClose() }} className={row}><Icon name="tools" size={18} className="text-ink/70" /><span className="min-w-0 flex-1 truncate">All <b>{b}</b> products</span></button></li>)}
            {items.map((p) => {
              const info = lowestSale(p)
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => { onOpenProduct(p.id); onClose() }} className={row}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-shop-bg text-ink/40">
                      {p.images?.[0] ? <img src={p.images[0]} alt="" width="40" height="40" loading="lazy" className="h-full w-full object-contain" /> : <Icon name={categoryIcon(p.category)} size={20} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-xs text-ink/70">{p.brand} · {formatPrice(info.sale)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
