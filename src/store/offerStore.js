import { create } from 'zustand'

/* Offers panel (step 12). open: the list is showing; activeId: the offer to scroll to / highlight. */
export const useOfferStore = create((set) => ({
  open: false,
  activeId: null,
  openList: (activeId = null) => set({ open: true, activeId }),
  close: () => set({ open: false, activeId: null }),
}))

export default useOfferStore
