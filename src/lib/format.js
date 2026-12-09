// Shared display helpers (prices are INR).
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const formatPrice = (n) => inr.format(Number(n) || 0)

// "Apple MacBook Air 13 M3, 16GB / 512GB": the label shows the base (first) variant.
export const productTitle = (p) => {
  const v = p?.variants?.[0]?.label
  return v ? `${p.name}, ${v}` : p?.name || ''
}

// 'out' | 'low' | 'in'
export const stockState = (p) => {
  const s = Number(p?.stock) || 0
  return s <= 0 ? 'out' : s <= 3 ? 'low' : 'in'
}
