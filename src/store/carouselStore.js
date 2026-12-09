import { create } from 'zustand'

/* Carousel focus per zone (product id) plus the actions each mounted ZoneCarousel registers,
   so DOM overlays (FocusLabel) can drive the 3D carousel without living inside the Canvas. */
export const CAROUSEL_ZONES = ['laptops', 'mobiles', 'accessories']

export const useCarouselStore = create((set) => ({
  focus: { laptops: null, mobiles: null, accessories: null },
  actions: {}, // zone -> { go(dir), open() }
  setFocus: (zone, id) => set((s) => (s.focus[zone] === id ? s : { focus: { ...s.focus, [zone]: id } })),
  registerActions: (zone, a) => set((s) => ({ actions: { ...s.actions, [zone]: a } })),
  unregisterActions: (zone) =>
    set((s) => {
      const { [zone]: _gone, ...rest } = s.actions
      return { actions: rest }
    }),
}))

export default useCarouselStore
