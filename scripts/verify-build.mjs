// 8D: checks dist/ after `npm run build`: required files exist and no secret leaked into the bundle.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { existsSync as ex } from 'node:fs'
import dotenv from 'dotenv'

if (ex('.env')) dotenv.config()
const dist = 'dist'
const problems = []
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'offline.html', 'robots.txt', 'favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'og-image.png', '_headers'])
  if (!existsSync(join(dist, f))) problems.push(`missing dist/${f}`)

if (existsSync(join(dist, 'sw.js')) && readFileSync(join(dist, 'sw.js'), 'utf8').includes('__BUILD__')) problems.push('sw.js build id was not stamped')

const secrets = [process.env.SUPABASE_SERVICE_ROLE_KEY, process.env.OWNER_PASSWORD].filter((s) => s && s.length > 8)
function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(js|html|css|json|map|txt|webmanifest)$/.test(n)) {
      const t = readFileSync(p, 'utf8')
      for (const s of secrets) if (t.includes(s)) problems.push(`secret found in ${p}`)
    }
  }
}
if (existsSync(dist)) walk(dist)
else problems.push('dist/ not found. Run npm run build first')

if (problems.length) {
  problems.forEach((p) => console.error('x ' + p))
  process.exit(1)
}
console.log('Build verified: required files present, no secrets in the bundle.')
