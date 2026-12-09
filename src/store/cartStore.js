import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

/* Cart (step 6A). Lives in localStorage only: nothing is ever sent to a backend.
   item = { key, id, name, brand, category, variantLabel, colorway, unitPrice, qty }
   Prices / stock shown in the drawer are re-resolved against the live products (lib/cart.js). */
export const CART_KEY = 'technest-cart'
export const MAX_LINE_QTY = 10

const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi)
const keyOf = (i) => `${i.id}|${i.variantLabel || ''}`

// Drop anything malformed (old versions, hand-edited storage)
const sanitize = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((i) => i && i.id && i.name && Number.isFinite(Number(i.unitPrice)))
    .map((i) => ({
      ...i,
      key: keyOf(i),
      unitPrice: Number(i.unitPrice),
      qty: clamp(Math.floor(Number(i.qty)) || 1, 1, MAX_LINE_QTY),
    }))

// Private mode / blocked storage: fall back to memory so the cart still works for the session
const memory = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const storage = createJSONStorage(() => {
  try {
    localStorage.setItem('__technest', '1')
    localStorage.removeItem('__technest')
    return localStorage
  } catch {
    return memory
  }
})

export const useCartStore = create(
  persist(
    (set) => ({
      items: [],
      drawerOpen: false,
      ordered: false, // WhatsApp message opened for the current cart (not persisted)

      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false, ordered: false }),
      markOrdered: () => set({ ordered: true }),

      add: (item, max = MAX_LINE_QTY) =>
        set((s) => {
          const key = keyOf(item)
          const cap = Math.max(1, Math.min(max, MAX_LINE_QTY))
          const i = s.items.findIndex((x) => x.key === key)
          if (i === -1) return { ordered: false, items: [...s.items, { ...item, key, qty: Math.min(item.qty || 1, cap) }] }
          const next = s.items.slice()
          next[i] = { ...next[i], ...item, key, qty: Math.min(next[i].qty + (item.qty || 1), cap) }
          return { ordered: false, items: next }
        }),

      remove: (key) => set((s) => ({ ordered: false, items: s.items.filter((x) => x.key !== key) })),
      removeMany: (keys) => set((s) => ({ ordered: false, items: s.items.filter((x) => !keys.includes(x.key)) })),

      setQty: (key, qty, max = MAX_LINE_QTY) =>
        set((s) => ({
          ordered: false,
          items: s.items.map((x) => (x.key === key ? { ...x, qty: clamp(Math.floor(qty) || 1, 1, Math.max(1, Math.min(max, MAX_LINE_QTY))) } : x)),
        })),

      clear: () => set({ items: [], ordered: false }),
    }),
    {
      name: CART_KEY,
      version: 1,
      storage,
      partialize: (s) => ({ items: s.items }),
      merge: (persisted, current) => ({ ...current, items: sanitize(persisted?.items) }),
    }
  )
)

export const selectCartCount = (s) => s.items.reduce((n, i) => n + (i.qty || 1), 0)
export const selectSubtotal = (s) => s.items.reduce((n, i) => n + i.unitPrice * i.qty, 0)

// Keep several tabs in sync
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CART_KEY) useCartStore.persist.rehydrate()
  })
}

export default useCartStore
