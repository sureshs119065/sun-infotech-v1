import * as THREE from 'three'

// Maps the free-text colorway from the database ("Space Black", "Awesome Iceblue") to a body colour.
// First match wins, so specific names come before generic ones.
const RULES = [
  [/space black/, '#1f2023'],
  [/midnight/, '#1c2230'],
  [/nightfall|onyx|obsidian|jet|carbon/, '#17181a'],
  [/graphite/, '#3b3d41'],
  [/gr[ae]y|eclipse/, '#6b6e73'],
  [/titanium/, '#b8b0a2'],
  [/platinum|silver|cloud/, '#cfd1d4'],
  [/white/, '#efede9'],
  [/pink/, '#e8b4bd'],
  [/ice ?blue|bay blue/, '#9fc4e2'],
  [/blue/, '#5b82c0'],
  [/black/, '#1a1b1d'],
  [/emerald|jade|green/, '#2f8a68'],
  [/purple/, '#7d63ad'],
]

export const resolveColor = (colorway = '', fallback = '#cfd1d4') => {
  const s = String(colorway).toLowerCase()
  for (const [re, hex] of RULES) if (re.test(s)) return hex
  return fallback
}

export const hasRGB = (colorway = '') => /rgb/i.test(colorway)
export const isTitanium = (colorway = '') => /titanium/i.test(colorway)

// amount > 0 lightens toward white, < 0 darkens toward black
export const shade = (hex, amount) => {
  const c = new THREE.Color(hex)
  return `#${c.lerp(new THREE.Color(amount >= 0 ? '#ffffff' : '#000000'), Math.abs(amount)).getHexString()}`
}

export const isDark = (hex) => {
  const c = new THREE.Color(hex)
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.25
}
