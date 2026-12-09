import { create } from 'zustand'

// Service Desk panel (7A): opened by the Services tab or by tapping the desk in the 3D room.
export const useServiceStore = create((set) => ({
  open: false,
  openPanel: () => set({ open: true }),
  closePanel: () => set({ open: false }),
}))

export default useServiceStore
