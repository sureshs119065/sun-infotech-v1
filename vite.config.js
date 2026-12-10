import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// 8C/8D build helpers: stamps the service worker with a build id, emits robots.txt + sitemap.xml and
// injects canonical / Open Graph URLs when VITE_SITE_URL is set (e.g. https://technest.example.com).
function technestBuild(siteUrl) {
  const build = Date.now().toString(36)
  let outDir = 'dist'
  const site = siteUrl.replace(/\/+$/, '')
  return {
    name: 'technest-build',
    configResolved(c) { outDir = c.build.outDir },
    transformIndexHtml(html) {
      if (!site) return html.replace(/\s*<!--site-tags-->/, '')
      const tags = [
        `<link rel="canonical" href="${site}/" />`,
        `<meta property="og:url" content="${site}/" />`,
        `<meta property="og:image" content="${site}/og-image.png" />`,
        `<meta name="twitter:image" content="${site}/og-image.png" />`,
      ].join('\n    ')
      return html.replace('<!--site-tags-->', tags)
    },
    closeBundle() {
      const sw = join(outDir, 'sw.js')
      if (existsSync(sw)) writeFileSync(sw, readFileSync(sw, 'utf8').replaceAll('__BUILD__', build))
      const robots = ['User-agent: *', 'Allow: /', 'Disallow: /owner', 'Disallow: /dev', site ? `Sitemap: ${site}/sitemap.xml` : ''].filter(Boolean).join('\n') + '\n'
      writeFileSync(join(outDir, 'robots.txt'), robots)
      if (site) {
        writeFileSync(
          join(outDir, 'sitemap.xml'),
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}/</loc></url>\n</urlset>\n`
        )
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), technestBuild(env.VITE_SITE_URL || '')],
    server: { host: true, port: 5173 }, // host:true lets you test on your phone via LAN IP
    build: {
      target: 'es2020',
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          // Function form (not an object): the object form pulled Vite's preload helper into the r3f chunk,
          // so every page (even the 2D Classic Shop) downloaded three + r3f. Now only the 3D store loads them.
          manualChunks(id) {
            if (id.includes('vite/preload-helper') || id.includes('vite/modulepreload-polyfill')) return 'vendor'
            if (!id.includes('node_modules')) return undefined
            if (/node_modules\/three\//.test(id)) return 'three'
            if (/node_modules\/(@react-three\/postprocessing|postprocessing|n8ao)\//.test(id)) return 'fx'
            if (/node_modules\/@react-three\//.test(id)) return 'r3f'
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler|zustand|framer-motion)\//.test(id)) return 'vendor'
            return undefined
          },
        },
      },
    },
  }
})
