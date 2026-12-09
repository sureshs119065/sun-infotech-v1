import { create } from 'zustand'

export const MAX_COMPARE = 3

/* Compare list (max 3 products) and the comparison panel. In memory only: nothing is saved. */
export const useCompareStore = create((set, get) => ({
  ids: [],
  open: false,
  has: (id) => get().ids.includes(id),
  toggle: (id) =>
    set((s) => {
      if (s.ids.includes(id)) return { ids: s.ids.filter((x) => x !== id) }
      if (s.ids.length >= MAX_COMPARE) return s
      return { ids: [...s.ids, id] }
    }),
  remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id), open: s.ids.length <= 1 ? false : s.open })),
  clear: () => set({ ids: [], open: false }),
  openPanel: () => set((s) => (s.ids.length ? { open: true } : s)),
  closePanel: () => set({ open: false }),
}))

export default useCompareStore
