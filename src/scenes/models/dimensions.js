/* Nominal real-world footprint of each procedural model, in metres (width, depth, height) at scale 1.
   Step 4C uses this to fit products into table / shelf / cubby slots; ProductModel uses it to
   fit custom GLB files to the same size. */
export const MODEL_DIMENSIONS = {
  laptop: { w: 0.32, d: 0.22, h: 0.22 },
  desktop: { w: 0.85, d: 0.5, h: 0.53 },
  allInOne: { w: 0.6, d: 0.3, h: 0.5 },
  phone: { w: 0.072, d: 0.0085, h: 0.152 },
  headphones: { w: 0.2, d: 0.1, h: 0.135 },
  smartwatch: { w: 0.05, d: 0.08, h: 0.08 },
  powerbank: { w: 0.068, d: 0.022, h: 0.14 },
}

// Which model a product uses. Accessories read specs.type, then fall back to the name.
export function modelKind(product = {}) {
  const { category, specs = {}, name = '' } = product
  if (category === 'laptop') return 'laptop'
  if (category === 'desktop') return /imac|all[- ]in[- ]one/i.test(name) ? 'allInOne' : 'desktop'
  if (category === 'phone') return 'phone'
  const t = String(specs.type || '').toLowerCase()
  if (['headphones', 'smartwatch', 'powerbank'].includes(t)) return t
  if (/watch|band/i.test(name)) return 'smartwatch'
  if (/head|buds|airpod|wh-|tune/i.test(name)) return 'headphones'
  return 'powerbank'
}
