import { useEffect, useState } from 'react'

/* true while the media query matches, e.g. useMedia('(min-width: 1024px)'). Updates on resize / rotate. */
export default function useMedia(query) {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false)
  const [on, setOn] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(query)
    const h = () => setOn(mq.matches)
    h()
    mq.addEventListener?.('change', h)
    return () => mq.removeEventListener?.('change', h)
  }, [query])
  return on
}
