import * as THREE from 'three'

/* Procedural screen / keyboard textures drawn on a canvas (no image downloads).
   Cached per kind + theme, shared by every product. */
const cache = new Map()

const THEMES = [
  { a: '#16A34A', b: '#052e16', c: '#86efac' }, // brand green
  { a: '#D9D3C7', b: '#5b4630', c: '#A67C52' }, // beige / wood
  { a: '#3b82f6', b: '#0b1020', c: '#93c5fd' }, // blue night
]

function tex(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  cache.set(key, t)
  return t
}

function backdrop(g, w, h, th) {
  const grad = g.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, th.a)
  grad.addColorStop(1, th.b)
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,255,255,0.10)'
  g.beginPath()
  g.arc(w * 0.78, h * 0.22, Math.min(w, h) * 0.42, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = 'rgba(0,0,0,0.18)'
  g.beginPath()
  g.arc(w * 0.18, h * 0.95, Math.min(w, h) * 0.55, 0, Math.PI * 2)
  g.fill()
}

function chevron(g, cx, cy, s, color) {
  g.strokeStyle = color
  g.lineWidth = s * 0.28
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(cx - s, cy + s * 0.5)
  g.lineTo(cx, cy - s * 0.5)
  g.lineTo(cx + s, cy + s * 0.5)
  g.stroke()
}

// kind: 'laptop' (16:10) | 'desktop' (16:9) | 'phone' (9:19.5) | 'watch' (square)
// 12 distinct looks: the 3 brand themes + 9 hue-shifted ones, so neighbouring products never match
const themeFor = (n) => {
  if (n < THEMES.length) return THEMES[n]
  const h = (n * 47) % 360
  return { a: `hsl(${h} 70% 46%)`, b: `hsl(${h} 55% 9%)`, c: `hsl(${h} 85% 78%)` }
}
const VARIANTS = 12

/* The product's real photo as a screen texture (cover-fit). Shows a dark placeholder until the
   image loads; if it fails the texture keeps the placeholder. Cached per url + kind. */
const SIZES = { laptop: [1024, 640], desktop: [1024, 576], phone: [360, 780], watch: [256, 256] }
export function photoScreen(url, kind = 'laptop') {
  const key = `ph|${kind}|${url}`
  if (cache.has(key)) return cache.get(key)
  const [w, h] = SIZES[kind] || SIZES.laptop
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  g.fillStyle = '#101214'
  g.fillRect(0, 0, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  cache.set(key, t)
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.decoding = 'async'
  img.onload = () => {
    const r = Math.max(w / img.width, h / img.height) // cover
    const dw = img.width * r
    const dh = img.height * r
    g.fillStyle = '#fff'
    g.fillRect(0, 0, w, h)
    g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
    t.needsUpdate = true
  }
  img.onerror = () => console.warn('[screens] photo failed to load:', url)
  img.src = url
  return t
}

export function wallpaper(kind = 'laptop', seed = 0) {
  const n = seed % VARIANTS
  const th = themeFor(n)
  const key = `wp|${kind}|${n}`
  if (kind === 'phone') {
    return tex(key, 360, 780, (g, w, h) => {
      backdrop(g, w, h, th)
      g.fillStyle = 'rgba(255,255,255,0.95)'
      g.textAlign = 'center'
      g.font = '600 150px Inter, system-ui, sans-serif'
      g.fillText('9:41', w / 2, 250)
      g.font = '500 30px Inter, system-ui, sans-serif'
      g.fillStyle = 'rgba(255,255,255,0.8)'
      g.fillText('Tuesday, 8 December', w / 2, 305)
      chevron(g, w / 2, h - 120, 26, 'rgba(255,255,255,0.85)')
    })
  }
  if (kind === 'watch') {
    return tex(key, 256, 256, (g, w, h) => {
      g.fillStyle = '#050505'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = th.c
      g.lineWidth = 6
      g.beginPath()
      g.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2)
      g.stroke()
      g.lineCap = 'round'
      g.strokeStyle = '#fff'
      g.lineWidth = 10 // hour hand (10:09)
      g.beginPath()
      g.moveTo(w / 2, h / 2)
      g.lineTo(w / 2 - 38, h / 2 - 44)
      g.stroke()
      g.lineWidth = 7 // minute hand
      g.beginPath()
      g.moveTo(w / 2, h / 2)
      g.lineTo(w / 2 + 14, h / 2 - 80)
      g.stroke()
      g.fillStyle = th.a
      g.beginPath()
      g.arc(w / 2, h / 2, 7, 0, Math.PI * 2)
      g.fill()
    })
  }
  const [w, h] = kind === 'desktop' ? [1024, 576] : [1024, 640]
  return tex(key, w, h, (g) => {
    backdrop(g, w, h, th)
    chevron(g, w / 2, h / 2 - 14, 46, 'rgba(255,255,255,0.92)')
    g.fillStyle = 'rgba(255,255,255,0.85)'
    g.textAlign = 'center'
    g.font = '700 34px Inter, system-ui, sans-serif'
    g.fillText('SUN INFOTECH', w / 2, h / 2 + 62)
  })
}

// Dark key grid used on laptop decks and desktop keyboards.
export function keyboardTexture() {
  return tex('keyboard', 512, 192, (g, w, h) => {
    g.fillStyle = '#0d0d0e'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#26262a'
    const rows = 5
    const pad = 6
    const ch = (h - pad * (rows + 1)) / rows
    for (let r = 0; r < rows; r++) {
      const y = pad + r * (ch + pad)
      if (r === rows - 1) {
        // space bar row
        g.fillRect(pad + 70, y, w - 2 * pad - 210, ch)
        g.fillRect(pad, y, 60, ch)
        g.fillRect(w - pad - 130, y, 124, ch)
        continue
      }
      const cols = 14
      const cw = (w - pad * (cols + 1)) / cols
      for (let c = 0; c < cols; c++) g.fillRect(pad + c * (cw + pad), y, cw, ch)
    }
  })
}
