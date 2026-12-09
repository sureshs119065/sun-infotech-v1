// 8C: static security audit. `npm run audit:security`. Exits 1 on any failure.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const fails = []
const ok = (m) => console.log('ok ' + m)
const walk = (d, out = []) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n)
    statSync(p).isDirectory() ? walk(p, out) : out.push(p)
  }
  return out
}

// 1. RLS on every table
const schema = readFileSync('supabase/schema.sql', 'utf8')
const tables = [...schema.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1])
for (const t of tables) {
  if (!new RegExp(`alter table public\\.${t}\\s+enable row level security`).test(schema)) fails.push(`RLS not enabled on ${t}`)
}
if (!fails.length) ok(`RLS enabled on all ${tables.length} tables (${tables.join(', ')})`)

// 2. Service-role key only in scripts/ and build tooling
const src = walk('src').filter((f) => /\.(js|jsx)$/.test(f))
const leaks = src.filter((f) => /service_role|SERVICE_ROLE/i.test(readFileSync(f, 'utf8')))
leaks.forEach((f) => fails.push(`service-role reference in ${f}`))
if (!leaks.length) ok('service-role key is not referenced anywhere in src/')

// 3. No sign-up / OAuth / password-reset calls in the app
const bad = src.filter((f) => /auth\.(signUp|signInWithOAuth|resetPasswordForEmail|signInWithOtp)/.test(readFileSync(f, 'utf8')))
bad.forEach((f) => fails.push(`forbidden auth call in ${f}`))
if (!bad.length) ok('no sign-up, OAuth, OTP or forgot-password calls')

// 4. Every exported async write in ownerData.js calls requireOwner()
const od = readFileSync('src/lib/ownerData.js', 'utf8')
const parts = od.split(/\nexport async function /).slice(1)
let n = 0
for (const part of parts) {
  const name = part.slice(0, part.indexOf('('))
  const body = part.split(/\nexport /)[0]
  if (!/requireOwner\(\)/.test(body)) fails.push(`ownerData.${name} does not call requireOwner()`)
  n++
}
if (!fails.some((f) => f.startsWith('ownerData'))) ok(`all ${n} owner actions call requireOwner()`)

// 5. Owner routes are guarded
const app = readFileSync('src/App.jsx', 'utf8')
if (!/<OwnerGuard>[\s\S]*<OwnerPanel/.test(app)) fails.push('/owner is not wrapped in OwnerGuard')
else ok('/owner is wrapped in OwnerGuard')

// 6. Hardening SQL present
try { readFileSync('supabase/step-8c.sql', 'utf8'); ok('supabase/step-8c.sql present') } catch { fails.push('supabase/step-8c.sql missing') }

if (fails.length) {
  fails.forEach((f) => console.error('x ' + f))
  process.exit(1)
}
console.log('\nSecurity audit passed.')
