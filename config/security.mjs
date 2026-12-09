// Single source of truth for security headers (8D). `npm run gen:headers` writes vercel.json and public/_headers.
export function buildCsp(supabaseUrl = '') {
  let host = 'https://*.supabase.co'
  let ws = 'wss://*.supabase.co'
  try {
    if (supabaseUrl) {
      const u = new URL(supabaseUrl)
      host = u.origin
      ws = `wss://${u.host}`
    }
  } catch { /* keep wildcard */ }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${host} ${ws} https://raw.githack.com https://raw.githubusercontent.com data: blob:`,
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ')
}

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin',
}
