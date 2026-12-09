// Optional: copies src/data/seed.js (products + services) into your Supabase tables.
//   npm run seed:products
// Skips a table that already has rows, so it never duplicates or overwrites your data.
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { products, services } from '../src/data/seed.js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('\n✖ Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env\n')
  process.exit(1)
}
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function seedTable(table, rows) {
  const { count, error } = await admin.from(table).select('*', { count: 'exact', head: true })
  if (error) throw new Error(`${table}: ${error.message}`)
  if (count > 0) return console.log(`  - ${table}: already has ${count} rows, skipped`)
  // let Postgres generate uuids; drop empty step-15 fields so seeding also works before step-15.sql is run
  const OPT = ['description', 'highlights', 'rating', 'rating_count', 'warranty', 'tags']
  const clean = rows.map(({ id, created_at, ...rest }) => {
    for (const k of OPT) if (rest[k] == null || (Array.isArray(rest[k]) && !rest[k].length)) delete rest[k]
    return rest
  })
  const { error: insErr } = await admin.from(table).insert(clean)
  if (insErr) throw new Error(`${table}: ${insErr.message}`)
  console.log(`  ✔ ${table}: inserted ${clean.length} rows`)
}

console.log('\nSeeding demo catalog\n')
try {
  await seedTable('products', products)
  await seedTable('services', services)
  console.log('\nDone.\n')
} catch (e) {
  console.error(`\n✖ ${e.message}\n`)
  process.exit(1)
}
