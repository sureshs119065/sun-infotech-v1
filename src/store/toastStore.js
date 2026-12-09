import { create } from 'zustand'

/* Tiny toast queue. toast.success('...'), toast.error('...'), toast.info('...'). Max 3 visible. */
let n = 0
export const useToastStore = create((set, get) => ({
  toasts: [],
  push: (message, type = 'info', ms = 3200) => {
    const id = ++n
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, type }] }))
    setTimeout(() => get().dismiss(id), ms)
    return id
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = {
  success: (m, ms) => useToastStore.getState().push(m, 'success', ms),
  error: (m, ms) => useToastStore.getState().push(m, 'error', ms ?? 4500),
  info: (m, ms) => useToastStore.getState().push(m, 'info', ms),
}

export default toast
