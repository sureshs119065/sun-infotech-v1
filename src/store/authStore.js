import { create } from 'zustand'
import { supabase } from '../lib/supabase'

const GENERIC_ERROR = 'Invalid credentials'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Owner check: owner_emails is readable only by an owner (RLS), so a row means owner.
async function verifyOwner(session) {
  const email = session?.user?.email?.toLowerCase()
  if (!supabase || !email) return false
  const { data, error } = await supabase
    .from('owner_emails')
    .select('email')
    .eq('email', email)
    .maybeSingle()
  return !error && Boolean(data)
}

let initialized = false

export const useAuthStore = create((set, get) => ({
  session: null,
  isOwner: false,
  loading: true,
  failedAttempts: 0,
  lockUntil: 0, // epoch ms; login refused until then

  init: async () => {
    if (initialized) return
    initialized = true
    if (!supabase) return set({ loading: false })

    const { data } = await supabase.auth.getSession()
    const session = data?.session ?? null
    const isOwner = session ? await verifyOwner(session) : false
    if (session && !isOwner) await supabase.auth.signOut()
    set({ session: isOwner ? session : null, isOwner, loading: false })

    supabase.auth.onAuthStateChange((event, next) => {
      // Defer: calling Supabase inside this callback can deadlock the auth lock.
      setTimeout(async () => {
        if (event === 'SIGNED_OUT') return set({ session: null, isOwner: false })
        if (event === 'TOKEN_REFRESHED' && next) return set({ session: next })
        if (event === 'SIGNED_IN' && next && get().session?.access_token !== next.access_token) {
          const ok = await verifyOwner(next)
          set({ session: ok ? next : null, isOwner: ok })
        }
      }, 0)
    })
  },

  login: async (email, password) => {
    const { lockUntil, failedAttempts } = get()
    if (Date.now() < lockUntil) return { ok: false, error: GENERIC_ERROR, locked: true }
    if (!supabase) return { ok: false, error: GENERIC_ERROR }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email).trim().toLowerCase(),
      password,
    })
    const session = data?.session ?? null
    const ok = !error && session ? await verifyOwner(session) : false

    if (ok) {
      set({ session, isOwner: true, failedAttempts: 0, lockUntil: 0 })
      return { ok: true }
    }

    // Valid Supabase user who is not the owner: sign out, same generic error.
    if (session) await supabase.auth.signOut()

    const attempts = failedAttempts + 1
    // Always slow down a failure; after 3 misses lock for 2,4,8... up to 30 seconds.
    await sleep(700)
    const lockSeconds = attempts >= 3 ? Math.min(2 ** (attempts - 2), 30) : 0
    set({
      failedAttempts: attempts,
      lockUntil: lockSeconds ? Date.now() + lockSeconds * 1000 : 0,
      session: null,
      isOwner: false,
    })
    return { ok: false, error: GENERIC_ERROR }
  },

  logout: async () => {
    if (supabase) await supabase.auth.signOut()
    set({ session: null, isOwner: false })
  },
}))
