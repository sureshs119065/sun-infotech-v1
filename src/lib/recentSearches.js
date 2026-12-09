const KEY = 'technest-recent-search'
const MAX = 6

export function getRecents() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX) : []
  } catch {
    return []
  }
}

export function addRecent(term) {
  const t = String(term || '').trim().slice(0, 60)
  if (!t) return getRecents()
  const next = [t, ...getRecents().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX)
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode */ }
  return next
}

export function clearRecents() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  return []
}
