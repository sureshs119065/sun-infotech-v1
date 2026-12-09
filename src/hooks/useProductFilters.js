import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { parseFilters } from '../lib/filters'

/* Filters, sort and search live in the URL (?q=&cat=&sort=&brand=&spec=&min=&max=&stock=&disc=&feat=),
   so Back works and links are shareable. update(patch, replace): null / '' / [] removes a key. */
export default function useProductFilters() {
  const [sp, setSp] = useSearchParams()
  const parsed = useMemo(() => parseFilters(sp), [sp])
  const update = useCallback(
    (patch, replace = false) => {
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) next.delete(k)
            else next.set(k, Array.isArray(v) ? v.join(',') : String(v))
          }
          return next
        },
        { replace }
      )
    },
    [setSp]
  )
  return { sp, parsed, update }
}
