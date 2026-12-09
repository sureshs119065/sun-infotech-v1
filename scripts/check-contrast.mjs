// WCAG contrast check for the TECHNEST design tokens (step 8B). Run: npm run check:contrast
// Text needs 4.5:1 (3:1 for large text and UI shapes). Exits 1 if a pair fails.
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (fg, bg, a) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)))
const lum = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const T = { offwhite: hex('#F5F3EF'), white: hex('#FFFFFF'), beige: hex('#D9D3C7'), wood: hex('#A67C52'), woodDark: hex('#7A5833'), ink: hex('#111111'), brand: hex('#16A34A'), brandDark: hex('#137538'), shopBg: hex('#F1F3F2'), amber800: hex('#92400E') }

const rows = [
  ['ink on off-white', T.ink, T.offwhite, 4.5],
  ['ink on white', T.ink, T.white, 4.5],
  ['ink/70 on white', mix(T.ink, T.white, 0.7), T.white, 4.5],
  ['ink/70 on off-white', mix(T.ink, T.offwhite, 0.7), T.offwhite, 4.5],
  ['ink/70 on beige', mix(T.ink, T.beige, 0.7), T.beige, 4.5],
  ['placeholder ink/60 on white', mix(T.ink, T.white, 0.6), T.white, 4.5],
  ['white on ink', T.white, T.ink, 4.5],
  ['off-white on ink', T.offwhite, T.ink, 4.5],
  ['white on brand-dark (buttons, toasts)', T.white, T.brandDark, 4.5],
  ['brand-dark text on white', T.brandDark, T.white, 4.5],
  ['brand-dark text on off-white', T.brandDark, T.offwhite, 4.5],
  ['brand-dark on brand/15 chip', T.brandDark, mix(T.brand, T.white, 0.15), 4.5],
  ['wood-dark text on white', T.woodDark, T.white, 4.5],
  ['wood-dark text on off-white', T.woodDark, T.offwhite, 4.5],
  ['wood-dark on wood/20 chip', T.woodDark, mix(T.wood, T.white, 0.2), 4.5],
  ['ink on shop bg', T.ink, T.shopBg, 4.5],
  ['ink/70 on shop bg', mix(T.ink, T.shopBg, 0.7), T.shopBg, 4.5],
  ['brand-dark on shop bg', T.brandDark, T.shopBg, 4.5],
  ['amber-800 (low stock) on white', T.amber800, T.white, 4.5],
  ['focus ring (ink) on off-white', T.ink, T.offwhite, 3],
  ['brand green vs white (UI shape only)', T.brand, T.white, 3],
  ['OLD white on brand #16A34A (not used for text)', T.white, T.brand, 0],
  ['OLD wood text on off-white (not used for text)', T.wood, T.offwhite, 0],
]

let bad = 0
for (const [name, fg, bg, min] of rows) {
  const r = ratio(fg, bg)
  const ok = r >= min
  if (!ok) bad++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2).padStart(5)}:1  (need ${min || 'n/a'})  ${name}`)
}
console.log(bad ? `\n${bad} pair(s) below target.` : '\nAll text pairs meet WCAG AA.')
process.exit(bad ? 1 : 0)
