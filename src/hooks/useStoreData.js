import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { applyProductChange, normalizeProduct } from '../lib/products'
import seed from '../data/seed'

// Loads products, services and settings from Supabase and falls back to src/data/seed.js when
// there is no backend or the request fails. Products are live (Supabase Realtime, step 4C):
// price, stock, added and deleted items update without a reload.
// liveStatus: 'off' (no backend / seed data) | 'connecting' | 'live' | 'offline'
// Last good backend load, kept for the session so list -> product page -> Back shows data at once
// (and the scroll position can be restored) instead of a loading flash. Always revalidated in the background.
let cache = null

export function useStoreData() {
  const [state, setState] = useState(() => cache ? { ...cache, loading: false } : {
    // With a backend we start empty (no flash of demo items); the loader waits for `loading`.
    products: supabase ? [] : seed.products,
    services: seed.services,
    offers: supabase ? [] : seed.offers,
    settings: seed.settings,
    loading: Boolean(supabase),
    source: 'seed', // 'seed' | 'supabase'
    error: null,
  })
  const [liveStatus, setLiveStatus] = useState('off')
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const load = useCallback(async () => {
    if (!supabase) {
      setState((s) => ({ ...s, loading: false, source: 'seed' }))
      return
    }
    if (!cache) setState((s) => ({ ...s, loading: true }))
    try {
      const [p, sv, st, of] = await Promise.all([
        supabase.from('products').select('*').order('created_at', { ascending: true }),
        supabase.from('services').select('*').order('sort_order', { ascending: true }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
        // offers: tolerant, so the store still works before step-12.sql has been run
        supabase.from('offers').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
      ])
      const err = p.error || sv.error || st.error
      if (err) throw err
      if (!alive.current) return
      setState({
        products: (p.data ?? []).map(normalizeProduct),
        services: sv.data ?? [], // includes inactive; filter with active in the Service Desk
        offers: of.error ? [] : of.data ?? [], // includes hidden / expired; filter with activeOffers()
        settings: { ...seed.settings, ...(st.data ?? {}) },
        loading: false,
        source: 'supabase',
        error: null,
      })
    } catch (error) {
      console.warn('[useStoreData] backend unavailable, using seed data:', error?.message || error)
      if (!alive.current) return
      setState({
        products: seed.products,
        services: seed.services,
        offers: seed.offers,
        settings: seed.settings,
        loading: false,
        source: 'seed',
        error,
      })
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (state.source === 'supabase' && !state.loading) cache = state
  }, [state])

  // Realtime: products. Only when the data really came from Supabase (never mix with seed items).
  const live = state.source === 'supabase'
  useEffect(() => {
    if (!supabase || !live) {
      setLiveStatus('off')
      return
    }
    let dropped = false
    setLiveStatus('connecting')

    // After a dropped connection, events may have been missed: refetch products once on reconnect.
    const resync = async () => {
      const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: true })
      if (!error && alive.current) setState((s) => ({ ...s, products: (data ?? []).map(normalizeProduct) }))
    }

    const channel = supabase
      .channel('technest-products')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload) => {
        setState((s) => ({ ...s, products: applyProductChange(s.products, payload) }))
      })
      .subscribe((status) => {
        if (!alive.current) return
        if (status === 'SUBSCRIBED') {
          setLiveStatus('live')
          if (dropped) {
            dropped = false
            resync()
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          dropped = true
          setLiveStatus('offline')
        }
      })

    // Store settings (single row): announcement, hours, WhatsApp number, labels... go live too
    const settingsChannel = supabase
      .channel('technest-settings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, (payload) => {
        if (payload.eventType === 'DELETE' || !payload.new) return
        setState((s) => ({ ...s, settings: { ...s.settings, ...payload.new } }))
      })
      .subscribe()

    // Services: any owner change (add, edit, hide, reorder, delete) refetches the list
    const servicesChannel = supabase
      .channel('technest-services')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, async () => {
        const { data, error } = await supabase.from('services').select('*').order('sort_order', { ascending: true })
        if (!error && alive.current) setState((s) => ({ ...s, services: data ?? [] }))
      })
      .subscribe()

    // Offers: any owner change refetches the list
    const offersChannel = supabase
      .channel('technest-offers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, async () => {
        const { data, error } = await supabase.from('offers').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true })
        if (!error && alive.current) setState((s) => ({ ...s, offers: data ?? [] }))
      })
      .subscribe()

    return () => {
      supabase.removeChannel(offersChannel)
      supabase.removeChannel(channel)
      supabase.removeChannel(settingsChannel)
      supabase.removeChannel(servicesChannel)
    }
  }, [live])

  return { ...state, liveStatus, reload: load }
}

export default useStoreData
