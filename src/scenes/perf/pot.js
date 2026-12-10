const MAX = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 512 : 1024
const near = (v) => Math.min(MAX, 2 ** Math.round(Math.log2(v)))

// Power-of-two copy of a finished canvas, <= 1024 (512 on phones). UVs are unchanged.
export default function pot(c) {
  const w = near(c.width), h = near(c.height)
  if (w === c.width && h === c.height) return c
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  out.getContext('2d').drawImage(c, 0, 0, w, h)
  return out
}
