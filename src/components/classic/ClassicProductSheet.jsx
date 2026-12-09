import { useState } from 'react'
import { Modal } from '../owner/ui'
import ProductActions from '../ProductActions'
import { formatPrice, stockState } from '../../lib/format'
import { priceInfo } from '../../lib/offers'
import { MAX_QTY, resolveSelection } from '../../store/selectionStore'

/* Product detail for the 2D Classic Shop: photos, variants, specs, quantity, Add to Cart and
   Buy Now on WhatsApp (same ProductActions as the 3D overlay). Bottom sheet on phones. */

const STOCK = {
  in: ['bg-brand/15 text-brand-dark', 'In stock'],
  low: ['bg-wood/20 text-wood-dark', 'Low stock'],
  out: ['bg-ink/10 text-ink/70', 'Out of stock'],
}

function Body({ product, settings, onSelection }) {
  const [variantIdx, setVariantIdx] = useState(0)
  const [qty, setQty] = useState(1)
  const [img, setImg] = useState(0)
  const sel = resolveSelection(product, { variantIdx, qty })
  onSelection(sel)
  const [stockCls, stockText] = STOCK[stockState(product)]
  const specs = Object.entries(product.specs || {}).filter(([k]) => k !== 'type')
  const images = product.images || []

  return (
    <div className="space-y-4 pt-1">
      <div>
        <div className="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-2xl bg-beige/40">
          {images[img] ? (
            <img src={images[img]} alt={`${product.name}, photo ${img + 1} of ${images.length}`} className="h-full w-full object-contain" />
          ) : (
            <span className="font-display text-3xl font-extrabold uppercase tracking-wide text-ink/30" aria-hidden="true">{product.category}</span>
          )}
        </div>
        {images.length > 1 && (
          <ul className="mt-2 flex gap-2 overflow-x-auto no-scrollbar" aria-label="Photos">
            {images.map((u, i) => (
              <li key={u} className="shrink-0">
                <button type="button" onClick={() => setImg(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === img} className={`h-12 w-12 overflow-hidden rounded-xl bg-white ring-2 ${i === img ? 'ring-ink' : 'ring-transparent'}`}>
                  <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-ink/70">{[product.category, product.brand].filter(Boolean).join(' · ')}</p>
        <h3 className="mt-0.5 font-display text-2xl font-extrabold leading-tight">{product.name}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="text-xl font-extrabold tabular-nums">{formatPrice(sel.unit)}</span>
          {sel.onSale && <span className="text-sm tabular-nums text-ink/50 line-through">{formatPrice(sel.mrp)}</span>}
          {sel.onSale && <span className="rounded-pill bg-brand/15 px-2.5 py-0.5 text-xs font-bold text-brand-dark">{sel.pct}% OFF</span>}
          <span className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${stockCls}`}>{stockText}</span>
        </div>
        {product.colorway && <p className="mt-1 text-sm text-ink/70">Colour: {product.colorway}</p>}
      </div>

      {product.variants?.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-ink/70">Configuration</legend>
          <div className="grid grid-cols-2 gap-2">
            {product.variants.map((v, i) => (
              <button key={`${v.label}-${i}`} type="button" aria-pressed={i === sel.variantIdx} onClick={() => setVariantIdx(i)} className={`min-h-[52px] rounded-xl px-2 text-left ${i === sel.variantIdx ? 'bg-ink text-white' : 'bg-white shadow-soft'}`}>
                <span className="block px-1 text-sm font-semibold leading-tight">{v.label}</span>
                <span className={`block px-1 text-[11px] tabular-nums ${i === sel.variantIdx ? 'text-white/80' : 'text-ink/70'}`}>{formatPrice(priceInfo(product, v.price).sale)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {specs.length > 0 && (
        <dl className="rounded-2xl bg-white p-3 text-sm shadow-soft">
          {specs.map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-ink/5 py-1.5 last:border-0">
              <dt className="w-24 shrink-0 text-ink/70">{k}</dt>
              <dd className="min-w-0 break-words font-semibold">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="flex items-center justify-between rounded-2xl bg-white px-3 py-1 shadow-soft">
        <span className="text-sm font-semibold" id="classic-qty">Quantity</span>
        <div className="flex items-center" role="group" aria-labelledby="classic-qty">
          <button type="button" aria-label="Decrease quantity" disabled={sel.qty <= 1} onClick={() => setQty(Math.max(1, sel.qty - 1))} className="tap rounded-full text-xl font-bold disabled:opacity-30">−</button>
          <span className="w-8 text-center text-base font-bold tabular-nums" aria-live="polite">{sel.qty}</span>
          <button type="button" aria-label="Increase quantity" disabled={sel.qty >= Math.min(sel.maxQty, MAX_QTY)} onClick={() => setQty(sel.qty + 1)} className="tap rounded-full text-xl font-bold disabled:opacity-30">+</button>
        </div>
      </div>
      <p className="text-right text-sm text-ink/70">Total <b className="text-ink tabular-nums">{formatPrice(sel.total)}</b></p>
    </div>
  )
}

export default function ClassicProductSheet({ product, settings, onClose }) {
  const [sel, setSel] = useState(null)
  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product ? product.name : 'Product'}
      footer={product && sel ? <div className="w-full"><ProductActions product={product} selection={sel} settings={settings} /></div> : null}
    >
      {product && <Body key={product.id} product={product} settings={settings} onSelection={setSel} />}
    </Modal>
  )
}
