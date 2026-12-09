import { useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import toast from '../../store/toastStore'
import { CATEGORIES, deleteProduct, duplicateProduct } from '../../lib/ownerData'
import { formatPrice, productTitle, stockState } from '../../lib/format'
import { priceInfo } from '../../lib/offers'
import ProductForm from '../../components/owner/ProductForm'
import { Confirm, btnPrimary } from '../../components/owner/ui'

/* Owner Products tab (7C): card list (phones first), search + category filter, add / edit /
   duplicate / delete with confirm. Changes go live through the products realtime channel. */

const STOCK = {
  in: ['bg-brand/15 text-brand-dark', (p) => `${p.stock} in stock`],
  low: ['bg-wood/20 text-wood-dark', (p) => `${p.stock} left`],
  out: ['bg-red-100 text-red-700', () => 'Out of stock'],
}

function Card({ p, busy, onEdit, onDuplicate, onDelete }) {
  const [cls, text] = STOCK[stockState(p)]
  const cat = CATEGORIES.find((c) => c.value === p.category)?.label || p.category
  const info = priceInfo(p)
  return (
    <li className="rounded-2xl bg-white p-3 shadow-soft">
      <div className="flex gap-3">
        <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-beige/50 font-display text-2xl font-extrabold text-ink/30">
          {p.images?.[0] ? <img src={p.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" /> : cat[0]}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-bold leading-snug">
            {productTitle(p)}
            {p.featured && <span className="ml-1.5 align-middle rounded-pill bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">★ Featured</span>}
          </p>
          <p className="mt-0.5 truncate text-xs text-ink/70">{[cat, p.brand, p.colorway].filter(Boolean).join(' · ')}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold tabular-nums">{formatPrice(info.sale)}</span>
            {info.on && <span className="text-xs tabular-nums text-ink/50 line-through">{formatPrice(info.mrp)}</span>}
            {info.on && <span className="rounded-pill bg-wood/20 px-2 py-0.5 text-xs font-bold text-wood-dark">{info.pct}% OFF</span>}
            <span className={`rounded-pill px-2 py-0.5 text-xs font-bold ${cls}`}>{text}</span>
          </div>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <button type="button" disabled={busy} onClick={onEdit} className="min-h-tap rounded-xl bg-ink text-sm font-semibold text-white active:bg-ink/85 disabled:opacity-40">Edit</button>
        <button type="button" disabled={busy} onClick={onDuplicate} className="min-h-tap rounded-xl bg-offwhite text-sm font-semibold active:bg-ink/10 disabled:opacity-40">{busy ? '…' : 'Duplicate'}</button>
        <button type="button" disabled={busy} onClick={onDelete} className="min-h-tap rounded-xl bg-red-50 text-sm font-semibold text-red-700 active:bg-red-100 disabled:opacity-40">Delete</button>
      </div>
    </li>
  )
}

export default function Products() {
  const { products = [], loading, source, liveStatus, reload } = useOutletContext()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [editor, setEditor] = useState({ open: false, product: null })
  const [toDelete, setToDelete] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const demo = source !== 'supabase'
  const refresh = () => liveStatus !== 'live' && reload()

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return products
      .filter((p) => (cat === 'all' || p.category === cat) && (!term || `${p.name} ${p.brand} ${p.colorway}`.toLowerCase().includes(term)))
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  }, [products, q, cat])

  const duplicate = async (p) => {
    setBusyId(p.id)
    try {
      const copy = await duplicateProduct(p)
      toast.success('Duplicated. Edit the copy now.')
      refresh()
      setEditor({ open: true, product: { ...copy, price: Number(copy.price), stock: Number(copy.stock) } })
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteProduct(toDelete, products)
      toast.success('Product deleted')
      setToDelete(null)
      refresh()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 md:px-8 md:py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold">Products</h1>
          <p className="text-xs text-ink/70">{products.length} total{loading ? ' · loading…' : ''}</p>
        </div>
        <button type="button" className={btnPrimary} disabled={demo} onClick={() => setEditor({ open: true, product: null })}>+ Add product</button>
      </div>

      {demo && (
        <p className="rounded-2xl bg-wood/15 px-4 py-3 text-sm text-ink/80" role="status">
          Demo data is showing because Supabase is not connected, so editing is turned off. Add your keys to <code>.env</code>, run the SQL and reload.
        </p>
      )}

      <div className="space-y-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, brand or colour" aria-label="Search products" className="min-h-tap w-full rounded-xl border border-ink/15 bg-white px-3 text-base placeholder:text-ink/60 focus:border-brand focus:outline-none" />
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Filter by category">
          {[{ value: 'all', label: 'All' }, ...CATEGORIES].map((c) => (
            <button key={c.value} type="button" aria-pressed={cat === c.value} onClick={() => setCat(c.value)} className={`min-h-tap shrink-0 rounded-pill px-4 text-sm font-semibold ${cat === c.value ? 'bg-ink text-white' : 'bg-white text-ink/70 shadow-soft'}`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-soft">
          <p className="font-semibold">{products.length ? 'No products match.' : 'No products yet.'}</p>
          {!demo && !products.length && <p className="mt-1 text-sm text-ink/70">Tap “Add product” or run <code>npm run seed:products</code>.</p>}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((p) => (
            <Card key={p.id} p={p} busy={busyId === p.id || demo} onEdit={() => setEditor({ open: true, product: p })} onDuplicate={() => duplicate(p)} onDelete={() => setToDelete(p)} />
          ))}
        </ul>
      )}

      <ProductForm open={editor.open} product={editor.product} products={products} onClose={() => setEditor((e) => ({ ...e, open: false }))} onSaved={refresh} />
      <Confirm
        open={Boolean(toDelete)}
        title="Delete product?"
        message={toDelete ? `“${toDelete.name}” will disappear from the store right away. This cannot be undone.` : ''}
        busy={deleting}
        onCancel={() => !deleting && setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
