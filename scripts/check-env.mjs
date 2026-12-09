// 8D: pre-deploy environment check. Fails on mistakes that would break or expose the site.
import { existsSync } from 'node:fs'
import dotenv from 'dotenv'

if (existsSync('.env')) dotenv.config()
const e = process.env
const errors = []
const warns = []

if (!e.VITE_SUPABASE_URL || !/^https:\/\/.+\.supabase\.co\/?$/.test(e.VITE_SUPABASE_URL)) warns.push('VITE_SUPABASE_URL missing or not https://<project>.supabase.co (the app will run on demo data)')
if (!e.VITE_SUPABASE_ANON_KEY) warns.push('VITE_SUPABASE_ANON_KEY missing (the app will run on demo data)')
if (e.VITE_SUPABASE_ANON_KEY && e.VITE_SUPABASE_ANON_KEY === e.SUPABASE_SERVICE_ROLE_KEY) errors.push('Anon key equals the service-role key. Use the PUBLIC anon key in VITE_SUPABASE_ANON_KEY.')
if (!/^\d{8,15}$/.test(e.VITE_OWNER_WHATSAPP || '')) errors.push('VITE_OWNER_WHATSAPP must be digits only with country code, no "+" (e.g. 919876543210)')
if (!e.VITE_SITE_URL) warns.push('VITE_SITE_URL not set: canonical URL, Open Graph image and sitemap.xml are skipped (e.g. https://technest.example.com)')
else if (!/^https:\/\/[^/\s]+$/.test(e.VITE_SITE_URL.replace(/\/+$/, ''))) errors.push('VITE_SITE_URL must start with https:// (no path)')
for (const k of Object.keys(e)) if (k.startsWith('VITE_') && /SERVICE_ROLE|OWNER_PASSWORD|SECRET/i.test(k)) errors.push(`${k} would be bundled into the browser. Rename it without the VITE_ prefix.`)
if (e.OWNER_PASSWORD && e.OWNER_PASSWORD.length < 12) warns.push('OWNER_PASSWORD is shorter than 12 characters')
if (e.OWNER_PASSWORD === 'change-this-strong-password') errors.push('OWNER_PASSWORD still has the example value')

warns.forEach((w) => console.warn('! ' + w))
errors.forEach((x) => console.error('x ' + x))
if (errors.length) process.exit(1)
console.log('Environment OK' + (warns.length ? ` (${warns.length} warning${warns.length > 1 ? 's' : ''})` : ''))
