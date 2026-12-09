/* 8D: only http(s) links from owner-editable settings reach href attributes (blocks javascript: / data:). */
export function safeHttpUrl(value) {
  if (!value || typeof value !== 'string') return null
  try {
    const u = new URL(value.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

export const safeTel = (value) => {
  const d = String(value || '').replace(/[^\d+]/g, '')
  return d.length >= 5 ? d : ''
}
