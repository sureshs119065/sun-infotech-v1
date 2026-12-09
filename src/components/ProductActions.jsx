import { useEffect, useRef, useState } from 'react'
import { useCartStore } from '../store/cartStore'
import { toast } from '../store/toastStore'
import { buildProductMessage, openWhatsApp } from '../lib/whatsapp'
import { formatPrice } from '../lib/format'

/* Add to Cart + Buy Now on WhatsApp for the overlay. variant="bar" is the compact sticky bottom bar of the
   Classic product page (price on the left, two buttons on the right); same logic. `selection` comes from resolveSelection().
   Out of stock (stock = 0) disables both. Buy Now is one tap: no form, no login. */
export default function ProductActions({ product, selection, settings, variant = 'card' }) {
  const add = useCartStore((s) => s.add)
  const openDrawer = useCartStore((s) => s.openDrawer)
  const [added, setAdded] = useState(false)
  const [error, setError] = useState('')
  const timer = useRef(null)
  const out = selection.maxQty === 0

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    setAdded(false)
    setError('')
  }, [product.id])

  const onAdd = () => {
    if (out) return
    add(
      {
        id: product.id,
        name: product.name,
        brand: product.brand,
        category: product.category,
        variantLabel: selection.variant?.label || '',
        colorway: product.colorway,
        unitPrice: selection.unit,
        qty: selection.qty,
      },
      selection.maxQty
    )
    setAdded(true)
    toast.success('Added to cart')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setAdded(false), 3000)
  }

  const onBuy = () => {
    if (out) return
    const res = openWhatsApp(buildProductMessage({ product, variant: selection.variant, qty: selection.qty, settings }), settings)
    setError(res.ok ? '' : res.error)
    if (!res.ok) toast.error(res.error)
  }

  if (variant === 'bar') {
    return (
      <div>
        {error && <p role="alert" className="pb-1 text-xs text-ink/70">{error}. Please call the store instead.</p>}
        <div className="flex items-center gap-3">
          <div className="min-w-0 shrink" aria-live="polite">
            {out ? (
              <p className="text-sm font-bold text-ink/70">Out of stock</p>
            ) : (
              <>
                <p className="text-lg font-extrabold leading-none tabular-nums text-brand-dark">{formatPrice(selection.total)}</p>
                <p className="mt-1 truncate text-[11px] leading-none text-ink/70">
                  {selection.onSale && <span className="line-through">{formatPrice(selection.mrp * selection.qty)}</span>}
                  {selection.onSale && selection.qty > 1 ? ' · ' : ''}
                  {selection.qty > 1 && <span>{selection.qty} items</span>}
                </p>
              </>
            )}
          </div>
          <div className="ml-auto grid shrink-0 grid-cols-2 gap-2">
            <button type="button" onClick={onAdd} disabled={out} className={`min-h-[48px] min-w-[104px] rounded-lg px-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40 ${added ? 'bg-brand-dark' : 'bg-ink active:bg-ink/85'}`}>
              {added ? 'Added ✓' : 'Add to Cart'}
            </button>
            <button type="button" onClick={onBuy} disabled={out} aria-label="Buy Now on WhatsApp" className="min-h-[48px] min-w-[104px] rounded-lg bg-brand-dark px-3 text-sm font-bold text-white active:bg-brand-dark/90 disabled:cursor-not-allowed disabled:opacity-40">
              Buy Now
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="h-5 flex items-center justify-between text-sm" aria-live="polite">
        {out ? (
          <span className="font-semibold text-ink/70">Out of stock</span>
        ) : (
          <span className="text-ink/70">
            Pick up at store · confirm on WhatsApp
          </span>
        )}
        {added && (
          <button type="button" onClick={openDrawer} className="font-semibold text-brand-dark underline-offset-2 hover:underline">
            View cart →
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onAdd}
          disabled={out}
          className={`min-h-[52px] rounded-pill px-3 text-[13px] xs:text-sm font-bold text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${added ? 'bg-brand-dark' : 'bg-ink active:bg-ink/85'}`}
        >
          {added ? 'Added to cart ✓' : 'Add to Cart'}
        </button>
        <button
          type="button"
          onClick={onBuy}
          disabled={out}
          className="min-h-[52px] rounded-pill px-3 text-[13px] xs:text-sm font-bold border-2 border-brand text-brand-dark bg-white active:bg-brand/10 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Buy Now on WhatsApp
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-ink/70">
          {error}. Ask the owner to add it in the Home page tab.
        </p>
      )}
    </div>
  )
}
