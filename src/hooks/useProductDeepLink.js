import { useEffect, useRef } from 'react'
import { useCameraStore, zoneForCategory } from '../store/cameraStore'

/* ?product=<id> deep link. Opens that product once the data has loaded, and keeps the address bar in
   sync (the link is added while a product is open and removed when it closes) so it can be shared. */
export function useProductDeepLink(products, ready) {
  const handled = useRef(false)
  const openProduct = useCameraStore((s) => s.openProduct)

  useEffect(() => {
    if (handled.current || !ready) return
    const id = new URLSearchParams(window.location.search).get('product')
    if (!id) {
      handled.current = true
      return
    }
    const p = products.find((x) => x.id === id)
    if (!p) return // not loaded yet (or unknown id: stays in the store view)
    handled.current = true
    const zone = zoneForCategory(p.category)
    if (zone) openProduct(id, { zone })
  }, [products, ready, openProduct])

  useEffect(
    () =>
      useCameraStore.subscribe((s, prev) => {
        if (s.activeProduct === prev.activeProduct) return
        const url = new URL(window.location.href)
        if (s.activeProduct) url.searchParams.set('product', s.activeProduct)
        else if (handled.current) url.searchParams.delete('product')
        window.history.replaceState(window.history.state, '', url)
      }),
    []
  )
}

export default useProductDeepLink
