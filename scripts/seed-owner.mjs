// Creates (or updates) the single owner account. Run from the terminal only.
//   npm run seed:owner             -> create owner, or update password if user exists
//   npm run reset:owner-password   -> same, but fails if the owner does not exist yet
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const log = (m) => console.log(`  ${m}`)
const fail = (m) => {
  console.error(`\n✖ ${m}\n`)
  process.exit(1)
}

const reset = process.argv.includes('--reset')
const url = process.env.VITE_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const email = (process.env.OWNER_EMAIL || '').trim().toLowerCase()
const password = process.env.OWNER_PASSWORD || ''

console.log(`\nTECHNEST owner ${reset ? 'password reset' : 'seed'}\n`)

if (!url || !serviceKey) fail('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env')
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('OWNER_EMAIL in .env is not a valid email')
if (password.length < 10) fail('OWNER_PASSWORD must be at least 10 characters')

// Guard: refuse to run with the anon key by mistake
try {
  const payload = JSON.parse(Buffer.from(serviceKey.split('.')[1], 'base64url').toString())
  if (payload.role && payload.role !== 'service_role') {
    fail(`SUPABASE_SERVICE_ROLE_KEY has role "${payload.role}". Use the service_role key.`)
  }
} catch {
  /* new-style non-JWT keys: skip the check */
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function findUserByEmail(target) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) fail(`Could not list users: ${error.message}`)
    const hit = data.users.find((u) => (u.email || '').toLowerCase() === target)
    if (hit) return hit
    if (data.users.length < 200) return null
  }
  return null
}

const existing = await findUserByEmail(email)

if (existing) {
  const { error } = await admin.auth.admin.updateUserById(existing.id, {
    password,
    email_confirm: true,
  })
  if (error) fail(`Could not update password: ${error.message}`)
  log(`✔ Owner exists (${email}), password updated`)
} else {
  if (reset) fail(`No user with email ${email}. Run "npm run seed:owner" first.`)
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) fail(`Could not create owner: ${error.message}`)
  log(`✔ Owner created (${email})`)
}

const { error: upErr } = await admin.from('owner_emails').upsert({ email }, { onConflict: 'email' })
if (upErr) fail(`Could not write owner_emails (did you run supabase/schema.sql?): ${upErr.message}`)
log('✔ Email registered in owner_emails')

console.log('\nDone. Log in at /owner/login. Keep .env private and never deploy it.\n')
