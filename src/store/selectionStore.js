import { create } from 'zustand'

/* What the customer picked in the Product Detail Overlay. Step 5B (Add to Cart / Buy Now on WhatsApp)
   reads { variantIdx, qty } from here together with the live product. */
export const useSelectionStore = create((set) => ({
  productId: null,
  variantIdx: 0,
  qty: 1,
  reset: (productId) => set({ productId, variantIdx: 0, qty: 1 }),
  setVariant: (variantIdx) => set({ variantIdx }),
  setQty: (qty) => set({ qty }),
}))

import { priceInfo } from '../lib/offers'

export const MAX_QTY = 10

// Safe reads: the product is live, so variants / stock can change under the selection.
export const resolveSelection = (product, { variantIdx, qty }) => {
  const variants = product?.variants || []
  const vi = Math.min(variantIdx, Math.max(0, variants.length - 1))
  const variant = variants[vi] || null
  const stock = Number(product?.stock) || 0
  const maxQty = Math.max(0, Math.min(stock, MAX_QTY))
  const q = maxQty === 0 ? 0 : Math.min(Math.max(1, qty), maxQty)
  const info = priceInfo(product, variant?.price ?? product?.price ?? 0)
  const unit = info.sale
  return { variant, variantIdx: vi, qty: q, maxQty, unit, mrp: info.mrp, save: info.save, pct: info.pct, onSale: info.on, total: unit * q }
}

export default useSelectionStore
