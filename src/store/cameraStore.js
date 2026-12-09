import { create } from 'zustand'
import { tap } from '../lib/haptics'

export const ZONE_NAMES = ['laptops', 'mobiles', 'accessories', 'services']

// Product category (products.category) -> zone name
export const zoneForCategory = (category) =>
  ({ laptop: 'laptops', desktop: 'laptops', phone: 'mobiles', accessory: 'accessories' })[category] || null

/* mode: 'store' | 'laptops' | 'mobiles' | 'accessories' | 'services' | 'product'
   activeZone: zone the camera is in (also kept while a product is open)
   activeProduct: product id while mode === 'product'
   productFocus: optional world [x,y,z] of the product, so the camera can move close to it
   arrived: true once the camera has settled (drives the zone label fade-in)
   uiOpen: true while a modal-like panel is open (Esc then closes the panel, not the zone) */
export const useCameraStore = create((set, get) => ({
  mode: 'store',
  activeZone: null,
  activeProduct: null,
  productFocus: null,
  arrived: true,
  uiOpen: false,

  goStore: () => {
    if (get().mode === 'store') return
    set({ mode: 'store', activeZone: null, activeProduct: null, productFocus: null, arrived: false })
  },

  goZone: (zone) => {
    if (!ZONE_NAMES.includes(zone) || get().mode === zone) return
    set({ mode: zone, activeZone: zone, activeProduct: null, productFocus: null, arrived: false })
  },

  // opts: { zone, focus: [x, y, z] }
  openProduct: (id, opts = {}) => {
    tap(10)
    set((s) => ({
      mode: 'product',
      activeProduct: id,
      activeZone: opts.zone ?? s.activeZone,
      productFocus: opts.focus ?? null,
      arrived: false,
    }))
  },

  closeProduct: () => {
    const { mode, activeZone } = get()
    if (mode !== 'product') return
    if (activeZone) set({ mode: activeZone, activeProduct: null, productFocus: null, arrived: false })
    else get().goStore()
  },

  // Esc / Back button: product -> zone -> store
  back: () => {
    const { mode } = get()
    if (mode === 'product') get().closeProduct()
    else if (mode !== 'store') get().goStore()
  },

  setArrived: (arrived) => set({ arrived }),
  setUiOpen: (uiOpen) => set({ uiOpen }),
}))

export const useCamera = useCameraStore
export default useCameraStore
