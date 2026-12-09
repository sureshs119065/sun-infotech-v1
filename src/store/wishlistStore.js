import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/* Saved (heart) products of the Classic Shop. localStorage only, memory fallback in private mode. */
const safe = {
  getItem: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
  removeItem: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
}

export const useWishlistStore = create(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] })),
    }),
    {
      name: 'technest-wishlist',
      version: 1,
      storage: createJSONStorage(() => safe),
      merge: (persisted, current) => ({ ...current, ids: Array.isArray(persisted?.ids) ? persisted.ids.filter((x) => typeof x === 'string') : [] }),
    }
  )
)

export default useWishlistStore
