# TECHNEST Virtual Store

3D virtual showroom for a computer + mobile shop. Customers browse in 3D, then order or book through the owner's WhatsApp. No customer accounts, no payments.

## Setup
1. `npm install`
2. Create a free project at supabase.com. Copy `.env.example` to `.env` and fill it in
   (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_OWNER_WHATSAPP`, plus the developer-only keys).
3. Supabase Dashboard -> SQL Editor -> paste `supabase/schema.sql` -> Run (once).
4. Supabase Dashboard -> Authentication: disable sign-ups and all social providers (see below).
5. `npm run seed:owner` creates the owner login from `OWNER_EMAIL` / `OWNER_PASSWORD`.
6. Optional: `npm run seed:products` copies the demo catalog into your database.
7. `npm run dev`, open the LAN URL on your phone, owner login is at `/owner/login`.

No `.env`? The app still runs on built-in demo data from `src/data/seed.js`.

## Supabase Auth settings
- Authentication -> Sign In / Providers -> Email: turn OFF "Allow new users to sign up".
- Same page: disable every social provider (Google, GitHub, etc.). Keep Email enabled.
- Email: "Confirm email" can stay on, the seed script confirms the owner automatically.
- Authentication -> Rate Limits: keep the defaults or tighten sign-in attempts.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run seed:owner` | Create the owner, or update the password if it exists |
| `npm run reset:owner-password` | Change the password (edit `OWNER_PASSWORD` in `.env` first) |
| `npm run seed:products` | Insert demo products and services (skips non-empty tables) |

## Data notes
- Prices are INR. `variants` is `[{ "label": "16GB / 512GB", "price": 144900 }]` where price is absolute.
- Accessories use `specs.type` = `headphones`, `smartwatch` or `powerbank` to pick the 3D model.
- `useStoreData()` returns `{ products, services, settings, loading, source, liveStatus, error, reload }`. With a backend it starts empty (no flash of demo items) and the loader waits for `loading`; without one it serves `seed.js`.

## 3D scene layout
- `src/scenes/roomConfig.js`: room size (14 x 14 x 4.2 m) and colour tokens, shared by every zone.
- `src/scenes/Room.jsx`: floor, walls, skirting, ceiling and light strips, contact shadows.
- `src/scenes/Showroom.jsx`: Canvas, lights, environment, loader and the top header.
- Quality: portrait phones get FOV 72, a camera pulled back, a 512px shadow map and no extra point lights.
- `src/scenes/Zones.jsx`: places zones from `ZONES` (roomConfig), labels from `settings.zone_labels`, hides zones via `settings.zones_visible`.
- `src/scenes/LaptopZone.jsx`, `MobileZone.jsx`: procedural zones (zone-local frame: origin on floor at wall, +z into room). `ZoneSign.jsx` is the shared overhead sign, `textures.js` the procedural wood.
- Slot helpers for step 4C: `LAPTOP_TABLE`, `mobileSlot(row, col)` in roomConfig.
- `AccessoriesZone.jsx` (cubbies + hooks, slots: `cubbySlot`, `hookSlot`), `ServiceZone.jsx` (counter, monitor from `services` data, pegboard, wall sign), `Logo.jsx` (3D text + chevron, bundled font).

## Camera and navigation (step 3)
- `src/store/cameraStore.js`: `useCamera()` with `mode` (`'store' | 'laptops' | 'mobiles' | 'accessories' | 'services' | 'product'`), `activeZone`, `activeProduct`, and `goStore()`, `goZone(name)`, `openProduct(id, { zone, focus })`, `closeProduct()`, `back()`. `zoneForCategory(category)` maps a product category to its zone.
- `src/scenes/cameraPoses.js`: start pose, zone poses (derived from `ZONES` in `roomConfig.js`), room clamping and orbit limits.
- `src/scenes/CameraRig.jsx`: free orbit in store mode (one finger orbit, two finger pinch + pan, camera kept inside the room); damped move to face a zone with orbit off and a slight pointer parallax on desktop. Leaving the store remembers the view and Back restores it. Esc or the Back button goes product -> zone -> store.
- `src/components/Navbar.jsx`: bottom pill (Store, Laptops, Mobiles, Accessories, Services, info, cart badge). Tabs for zones hidden in `settings.zones_visible` are removed.
- `src/store/cartStore.js`: persisted cart (see Step 6A/6B below). The navbar badge reads it.

## Product models (step 4A + 4B)
All procedural, no downloads, in `src/scenes/models/`. Every model takes `colorway` and `scale` (plus any group props such as `position`, `rotation`) and stands with its origin at the bottom-centre, facing +z.
- `Laptop.jsx` (open lid, glowing wallpaper screen, key grid), `DesktopSet.jsx` (monitor + tower + keyboard + mouse, or `allInOne` for iMac / All-in-One), `Smartphone.jsx` (rounded body, camera bump, screen), `Headphones.jsx`, `Smartwatch.jsx`, `PowerBank.jsx` (`capacity` prop changes the height).
- `ProductModel.jsx`: `<ProductModel product={p} scale={1} position={...} />` picks the model from `category` and `specs.type`. If `model_url` exists it loads the GLB with `useGLTF`, fits it to the same nominal size, shows the procedural model while loading and keeps it if the file fails.
- `dimensions.js`: `MODEL_DIMENSIONS` (real-world w/d/h in metres) and `modelKind(product)`; step 4C uses these to fit products into slots.
- `colorway.js` maps names like "Space Black" or "Awesome Iceblue" to a body colour; `screens.js` draws wallpapers and the keyboard on a canvas; `kit.js` caches geometries and materials so 33 products stay light on draw calls.
- Preview: `npm run dev`, then open `/dev/models` (development only) to check every seed product.

## Products in the room (step 4C + 4D)
- **Realtime** (`useStoreData`): subscribes to `products` (INSERT / UPDATE / DELETE) once data came from Supabase, so price, stock, new and deleted items update live. If the connection drops, products are refetched on reconnect. `liveStatus` is `'off' | 'connecting' | 'live' | 'offline'` (used by the 6B toasts). `src/lib/products.js` normalises rows and applies changes. Needs the realtime block already in `supabase/schema.sql`.
- **Placement**: `Zones.jsx` groups products by zone (`groupByZone`) and each zone renders `<ZoneCarousel zone products />`. Laptops/desktops stand on the oak table, phones fill the 3x3 shelves (column by column, a window over all phones), headphones hang on the hooks and watches/power banks stand in the cubbies. More items than slots are paged, never dropped.
- **Layout maths**: `src/scenes/carouselLayouts.js` is pure JS (no three.js): `layoutFor(zone, products, focusId)`, `neighbor(...)`, `DISPLAY` sizes and `GROW`. Slots come from `roomConfig.js` (`LAPTOP_TABLE`, `mobileSlot`, `cubbySlot`, `hookSlot`).
- **Carousel** (`ZoneCarousel.jsx`, `CarouselItem.jsx`): the focused item scales up (maath damping) and sways gently, neighbours glide aside. Input while the camera is in the zone: arrow keys move focus (phones: left/right = column, up/down = shelf), Enter opens, mouse wheel, drag or swipe glides, and on desktop parking the mouse near the left/right screen edge keeps gliding. Tap a non-focused item to focus it, tap the focused item to call `openProduct(id, { zone, focus })`. In the store view a tap flies to that zone. Hit areas are padded (min about 24 cm) for fingers.
- **Label** (`FocusLabel.jsx`): screen-space pill above the navbar with name + base variant, live price and stock chip, prev/next buttons and a tap-to-open middle. Wrapped to 2 lines at 360px.
- **Live edits**: a changed price/stock makes the item pop once; a deleted focused item hands focus to its neighbour; if the open product is deleted the camera returns to the zone.
- `useCarousel` store: `src/store/carouselStore.js` (`focus` per zone, registered `actions` so DOM controls can drive the 3D carousel).
- Deep link hook for 5B: calling `openProduct(id)` without `focus` is enough, the matching carousel focuses the item and supplies the close-up target.

## Product Detail Overlay (step 5A)
- `components/ProductOverlay.jsx`: opens when `cameraStore.mode === 'product'` (the camera is already closing in) and dims the room. Desktop (>= 768px): split view, viewer + white card. Mobile: bottom sheet with a drag handle and 3 snap points (peek 34% / half 62% / full 92%); drag the handle or tap it, swipe down past peek to close. Esc, the X, the backdrop and the Back button all close it. It reads the live product list, so price and stock change while open.
- `components/ProductViewer.jsx`: multi-angle viewer. Uploaded photos (`products.images`) become the views; with none, the procedural model turns in 10 steps and the thumbnails are captured from the model. Drag, arrows (also keyboard), thumbnails, caption "3 of 10 · drag or pick a view to turn".
- Card: category, title, price (follows the selected variant), colorway swatch, variant grid, specs (`specs.type` is hidden), stock status, quantity stepper (max = stock, up to 10).
- `store/selectionStore.js`: `{ variantIdx, qty }` + `resolveSelection(product, sel)` -> `{ variant, qty, maxQty, unit, total }`. Step 5B reads this.
- Hook for 5B: `<ProductOverlay products actions={(product, selection) => <Buttons />} />` renders the buttons under the stepper.

## Buttons and WhatsApp (step 5B)
- `lib/whatsapp.js`: `buildProductMessage`, `buildCartMessage`, `buildServiceMessage`, `buildWhatsAppUrl`, `openWhatsApp(text, settings)` (new tab, falls back to `window.location` if the popup is blocked, returns `{ ok, url, error }`). Number = `settings.whatsapp`, else `VITE_OWNER_WHATSAPP`.
- `components/ProductActions.jsx`: **Add to Cart** (black, turns green "Added to cart ✓" with "View cart →", reverts after 3 s) and **Buy Now on WhatsApp** (outlined green, one tap, no form or login). Message has product, variant, colorway, qty, price, total, `<site>/?product=<id>` and "Pick up at store." Both are disabled and show "Out of stock" when stock is 0. On phones the buttons sit in a sticky bar fixed to the bottom of the screen (visible at every sheet snap point).
- `store/cartStore.js` now has `add()` (merges by product + variant, capped at stock). Persistence, remove, clear and the drawer are in 6A (below).
- `hooks/useProductDeepLink.js`: `/?product=<id>` opens that product after the data loads; the link is added to the address bar while a product is open and removed when it closes.

## Compare (step 5C)
- `store/compareStore.js`: up to 3 product ids (`toggle`, `remove`, `clear`, `openPanel`, `closePanel`), in memory only.
- `CompareToggle.jsx` sits in the product overlay ("Compare (2/3)", disabled with "Max 3 products" when full, "View comparison →" from 2). `CompareChip.jsx` is a floating "Compare (n)" pill above the navbar while the list is not empty.
- `ComparePanel.jsx`: desktop = slide-up table (one column per product, sticky row labels, lowest price highlighted); mobile = slide-up sheet with swipeable cards (scroll-snap) and page dots. Rows: price, colorway, configs, every spec (union of keys, "—" when missing), stock. "View" opens the product; "Remove" / "Clear" edit the list. Prices and stock are live, deleted products drop out. Esc closes only the panel.


## Steps 6A + 6B: Cart and WhatsApp order

- `store/cartStore.js`: zustand + `persist` (localStorage key `technest-cart`, nothing goes to a backend). Actions: `add`, `remove`, `removeMany`, `setQty`, `clear`, `openDrawer`/`closeDrawer`, `markOrdered`. Malformed storage is sanitized, private mode falls back to memory, other tabs stay in sync.
- `lib/cart.js`: `resolveCart(items, products)` re-prices every line from the LIVE products and flags `out` / `gone` lines (excluded from the order). Quantities are trimmed to live stock.
- `components/CartDrawer.jsx`: bottom sheet on phones (drag handle, drag down to close), side card on desktop. Empty state, quantity stepper, remove, subtotal. No tax or payment line.
- 6B: **Order on WhatsApp** (one tap, no login, no form) uses `buildCartMessage`, then shows "Message opened in WhatsApp" with **Open WhatsApp again** and **Clear cart**. Missing number shows an inline error.
- `store/toastStore.js` + `components/Toaster.jsx`: `toast.success/error/info`.
- `hooks/useStoreData.js` now also subscribes to `store_settings` (announcement, hours, WhatsApp number... update live). Showroom toasts when live updates drop and return.


## Step 7A: Service Desk panel
- `components/ServicePanel.jsx`: opens from the **Services** tab or by tapping the desk in the 3D room (`ServiceZone.jsx`, flies to the desk first). Lists every ACTIVE row of `services` (sorted by `sort_order`), nothing hardcoded: name, description, from price, duration. Bottom sheet on phones (drag handle), side card on desktop. Esc / Back / switching tab closes it.
- Each card has **Book on WhatsApp** (never disabled, uses `buildServiceMessage`) and optional device, issue, preferred date/time fields. No IDs, no storage, no tracking. A missing WhatsApp number shows a toast and a call link.
- `store/serviceStore.js`: `open`, `openPanel()`, `closePanel()`.
- `useStoreData` now also subscribes to `services`, so owner changes (add, hide, reorder) go live.

## Step 7B: Owner shell and Dashboard
- `pages/OwnerPanel.jsx` (behind `OwnerGuard`) -> `pages/owner/OwnerLayout.jsx`: sidebar on desktop (>= 768px), top bar with Log out + bottom tab bar on phones. Routes: `/owner` (Dashboard), `/owner/products`, `/owner/services`, `/owner/home`. No Orders or Bookings tabs.
- `pages/owner/Dashboard.jsx`: total products, low-stock alerts (1 to 3 left), out-of-stock list, active services count, live status chip and refresh. Data comes from `useStoreData()` through `Outlet` context, so tabs share one live source.
- Products (7C), Services and Home page (7D) tabs show a "Coming in step ..." card until built.

## Steps 7C + 7D: Owner Products, Services, Home page
- Run `supabase/step-7d.sql` once after `schema.sql` (and `supabase/step-8c.sql` last, see 8C) (image type/size limits for the `product-images` bucket + a trigger that removes deleted products from the featured list). No RLS changes were needed.
- `lib/ownerData.js`: Zod schemas and every owner write (products, services, settings, image upload/cleanup). Each write re-checks the owner session; RLS (`is_owner()`) is the real guard.
- `/owner/products` (`pages/owner/Products.jsx` + `components/owner/ProductForm.jsx`): card list with search and category filter; add, edit, duplicate (opens the copy for editing), delete with confirm. Fields: name, brand, colorway, price (follows the first variant when variants exist), stock, variants, specs, accessory type, featured, optional `model_url`, multiple images (upload on pick with preview, reorder, first = cover; unused files are deleted from storage, files shared with another product are kept).
- `/owner/services` (`Services.jsx`): add, edit, delete, up/down reorder, hide/show. This is the only place service types are created; the Service Desk shows active rows only.
- `/owner/home` (`HomeSettings.jsx`): store name, hero title/subtitle, announcement, address, hours, phone, WhatsApp (digits only), Maps link, featured products (max 8), zone labels, zone show/hide (at least one stays visible). Saves to `store_settings` (id 1) and goes live through realtime. Unsaved-changes bar and warning.
- Shared UI in `components/owner/ui.jsx` (Modal = bottom sheet on phones, Field, Toggle, Confirm). Toasts work inside the owner panel.

## Steps 8A to 8D: Performance, UX, PWA/SEO, hardening
(8A and 8B below, 8C and 8D at the end)

### 8A + 8B
**8A Performance and Lite mode**
- `scenes/cameraPoses.js` `fovFor(w, h)`: adaptive FOV (76 at 360 px, 70 at 430 px, 58 portrait tablet, 50 desktop/landscape). `hooks/useViewport.js` adds `lowPower` (phones and touch devices).
- `Showroom.jsx`: dpr `[1, 1.5]` on phones (`[1, 2]` desktop), drei `PerformanceMonitor` moves a quality tier (`store/uiStore.js` `quality` 0 low / 1 medium / 2 high): shadow map 256/512/1024, shadows off and no Environment on low, glow lights only on high desktop, AA off on phones. Phones never exceed tier 1. A lost WebGL context switches to the Classic Shop.
- `pages/ClassicShop.jsx` (+ `components/classic/ClassicProductSheet.jsx`): 2D shop for no-WebGL devices or **Lite mode**. Category tabs (zone labels and visibility from settings), search, product grid, product sheet (variants, qty, **Add to Cart**, **Buy Now on WhatsApp**), active services with **Book on WhatsApp**, cart drawer, `?product=<id>` deep link. Same live data, cart and WhatsApp helpers as the 3D store.
- `pages/Home.jsx` picks 3D or Classic; the 3D bundle is not downloaded in Lite mode. Toggle Lite mode in the gear menu (top right); "3D store" in the Classic shop switches back.
- `index.css`: no horizontal scroll (`overflow-x` hidden, `min-w-0` and scroll containers in the layouts). Designed and checked for 360 / 390 / 430 / 768 / 1280 px.

**8B UX and accessibility**
- `components/LoadingScreen.jsx`: brand mark, progress bar, rotating tips, "Taking long? Use Lite mode" after 6 s.
- `components/OnboardingHint.jsx`: "Drag to look around · Tap a zone below", shown once (first touch or key dismisses it). "Show tips again" in settings.
- `components/SettingsMenu.jsx`: Lite mode, **Ambient sound** (off by default and always off on load, generated with WebAudio in `lib/ambient.js`, no files), **Reduce motion** (follows the device, or force it: `html[data-motion=reduce]`, framer-motion `reducedMotion`, camera easing and carousel sway), auto-quality readout, keyboard shortcut list.
- `components/A11y.jsx`: keys `1-4` zones, `0` whole store, `C` cart, `?` shortcuts (arrows / Enter / Esc already work); screen-reader live region announcing the zone and focused product; skip link; ARIA labels on the canvas region, dialogs, switches and tabs.
- Focus ring: 3 px dark outline with a white halo (visible on light, dark and green surfaces).
- Contrast: `npm run check:contrast` checks the token pairs against WCAG AA. Fixes: text and buttons with white text use `brand-dark` (#137538, 5.8:1) instead of #16A34A (3.3:1); small wood text uses `wood-dark` (#7A5833); secondary text is at least ink/70; placeholders ink/60.

## Step 8C: SEO, installable app, offline, security review
**SEO**
- `components/SEO.jsx`: `<SEO settings />` (in Home) keeps title, description, Open Graph/Twitter tags and `ElectronicsStore` JSON-LD (name, address, phone, hours, map) in step with store settings. `RobotsMeta` (in App) marks everything except `/` as `noindex`.
- `index.html`: manifest, SVG favicon, Apple touch icon, Open Graph tags. With `VITE_SITE_URL` set, the build injects the canonical URL and `og:image`, and writes `sitemap.xml`. `robots.txt` is always written (blocks `/owner`, `/dev`). `public/og-image.png` is 1200x630.

**PWA / offline**
- `public/manifest.webmanifest` + `public/icons/` (192, 512, maskable). `public/sw.js` is registered in production only (`lib/pwa.js`): `/assets`, icons and manifest cache-first, page loads network-first with `offline.html` fallback. It never touches Supabase, WhatsApp, other origins, non-GET requests or `/owner`. Each build stamps a new cache; a new deploy shows "New version ready".
- `components/OfflineBanner.jsx`: banner while offline. `pages/NotFound.jsx`: real 404.
- **Add to Home Screen**: customers get "Install TECHNEST app" in the gear menu. The owner panel has `components/owner/InstallBanner.jsx` above the tab bar (phones): one-tap Install on Android/Chrome, and "Share -> Add to Home Screen" steps on iOS Safari. Dismissible, hidden once installed.

**Security review** (`npm run audit:security` checks items 1 to 5 automatically)
1. **RLS covers every table**: `products`, `services`, `store_settings`, `owner_emails` all have RLS on. Public read on the first three; writes only when `is_owner()` (email in `owner_emails`). `owner_emails` is readable only by the owner and has no write policy at all. Storage `product-images`: public read, owner-only write, images only, 5 MB.
2. **Second lock** (`supabase/step-8c.sql`, run once): anon loses insert/update/delete/truncate on every table, and the browser can never insert or delete the settings row or edit `owner_emails`.
3. **Service-role key only in `scripts/`** (`seed-owner`, `seed-products`). Never referenced in `src/`, never prefixed `VITE_`; `check:env` and `verify:build` fail if it appears in env names or in `dist/`.
4. **Sign-ups disabled**: the app has no sign-up, OAuth, OTP or forgot-password call. Also switch sign-ups and social providers off in the Supabase dashboard (see Supabase Auth settings).
5. **Owner-only checks on every owner action**: all 10 writes in `lib/ownerData.js` call `requireOwner()`, and `/owner/*` sits behind `OwnerGuard`. RLS is the real guard; these checks give clear errors.
6. **Login rate limit**: the client adds a 700 ms delay on every failure and locks sign-in for 2, 4, 8... up to 30 s after 3 misses. This is only a speed bump, since an attacker can skip the UI. The real limit is Supabase: Authentication -> Rate Limits, lower "sign-ins and sign-ups" per 5 minutes per IP. Use a long unique owner password.
7. Browser hardening (`config/security.mjs`): strict CSP, nosniff, frame-deny, referrer policy, permissions policy, HSTS; owner-entered links must be http(s) (`lib/safeUrl.js`); root `AppErrorBoundary` recovery screen.

## Step 8D: Deploy and docs
### Scripts added
| Command | What it does |
|---|---|
| `npm run audit:security` | Static security audit (see 8C) |
| `npm run check:env` | Validates env values before deploy |
| `npm run gen:headers` | Writes `vercel.json`, `public/_headers`, `public/_redirects` from `config/security.mjs` |
| `npm run verify:build` | Checks `dist/` has all files and no secrets |
| `npm run predeploy` | Runs all of the above plus contrast check and build |

### Free deployment: Vercel
1. Push the project to GitHub (`.env` is git-ignored). 2. vercel.com -> Add New -> Project -> import the repo. Framework: Vite, build `npm run build`, output `dist`.
3. Settings -> Environment Variables. **Only these four**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_OWNER_WHATSAPP`, `VITE_SITE_URL`. **Never** add `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_EMAIL` or `OWNER_PASSWORD`; they stay on your computer for the scripts.
4. Deploy. `vercel.json` (committed) adds security headers, cache rules and the SPA rewrite so `/owner` and `/?product=` links work on refresh.

### Free deployment: Netlify
Add new site -> import from Git. Build `npm run build`, publish `dist`. Add the same four `VITE_*` variables (Site configuration -> Environment variables). `public/_headers` and `public/_redirects` are copied into `dist` automatically.

### Supabase production settings
1. SQL Editor, in order: `schema.sql`, `step-7d.sql`, `step-8c.sql`.
2. Authentication -> Sign In / Providers: Email on, **"Allow new users to sign up" off**, every social provider off.
3. Authentication -> URL Configuration: Site URL = your final domain; add it to Redirect URLs.
4. Authentication -> Rate Limits: tighten sign-in attempts. Authentication -> Password: minimum length 12+.
5. Database -> Replication: `products`, `store_settings`, `services` enabled for Realtime (already in `schema.sql`).
6. Project Settings -> API: copy only the **anon** key to the host. Keep the service-role key private; rotate it there if it ever leaks.
7. Free projects pause after about a week without activity: open the dashboard now and then, or ping the site.
8. Storage: confirm `product-images` is public read with the 5 MB image-only limit.

### Custom domain tips
- Vercel: Project -> Settings -> Domains -> add `shop.yourdomain.com` (or the apex), then create the DNS record it shows (CNAME for subdomains, A record for apex). HTTPS is automatic. Netlify: Domain management -> Add a domain, same idea.
- After the domain works: set `VITE_SITE_URL` to it (https, no trailing slash), redeploy, update the Supabase Site URL, and re-run `npm run gen:headers` if the Supabase URL changed.
- Submit `https://<domain>/sitemap.xml` in Google Search Console. WhatsApp links and Open Graph previews use `VITE_SITE_URL` / the live origin, so test a shared `/?product=<id>` link after the switch.

### Rotate the owner password
1. Edit `OWNER_PASSWORD` in your local `.env` (12+ characters). 2. Run `npm run reset:owner-password`. 3. Existing sessions end on their next token refresh; log in again at `/owner/login`. Change the owner email by editing `OWNER_EMAIL` and running `npm run seed:owner`, then delete the old row from `owner_emails` in the SQL Editor.

### Test checklist
Run on **desktop Chrome**, **Android Chrome** and **iOS Safari** (use the deployed HTTPS URL; the service worker and install prompt need HTTPS).
- [ ] Loading screen shows, tips appear once, store loads with no horizontal scroll at 360 / 390 / 430 / 768 / 1280 px.
- [ ] Browse: drag to look around, tap each navbar zone, glide/swipe the carousel, arrow keys on desktop, Esc/Back goes product -> zone -> store.
- [ ] Open a product: variants change price, quantity stepper stops at stock, out-of-stock disables both buttons, Compare up to 3.
- [ ] Add to Cart (button turns green, reverts after 3 s), cart persists after reload, remove / quantity / clear.
- [ ] **Buy Now on WhatsApp** and **Order on WhatsApp**: WhatsApp opens with product, variant, colorway, qty, total and link prefilled. Pop-up blocked: same tab opens WhatsApp.
- [ ] **Service booking**: only active services listed; **Book on WhatsApp** works with and without the optional fields.
- [ ] `/?product=<id>` deep link opens that product; unknown URL shows the 404 page.
- [ ] Lite mode on/off, Reduce motion, ambient sound (off on every load), keyboard shortcuts `1-4 0 C ?`.
- [ ] Owner: `/owner/login` rejects a wrong password with "Invalid credentials"; a visitor cannot open `/owner`; sign-up is impossible.
- [ ] **Owner edits go live**: with the store open on a second device, change a price, stock, announcement, a service and a zone label in the owner panel; the store updates without a reload.
- [ ] Offline: turn on airplane mode after one visit; the banner shows and the shell loads.
- [ ] Install: Android shows Install (gear menu, owner panel banner); iOS Safari: Share -> Add to Home Screen.
- [ ] Run `npm run predeploy` before each release.

### Known limitations and future ideas
- Orders and bookings exist only as WhatsApp messages: no history, status or stock decrement. Stock is edited by the owner.
- Cart lives in the browser's localStorage (per device, cleared with site data).
- Procedural 3D models are simplified; a `model_url` GLB per product gives real detail but must be hosted on a domain allowed in the CSP `connect-src`.
- The environment HDR is fetched from a public CDN at runtime; if it fails, the scene falls back to plain lighting.
- iOS cannot show an install prompt, so the owner follows the manual Share steps.
- Client-side login throttling is a speed bump; rely on Supabase rate limits.
- Single owner account, no staff roles or audit log. Single store location, INR only, no payments.
- Ideas: multiple owner accounts with roles, product reviews, in-store pickup slots, analytics (privacy-friendly), AR "view in room" with GLB, barcode stock updates, Hindi/Tamil language toggle, push notifications for restocks.

### Final project tree
```
.env.example
.gitignore
README.md
config/security.mjs
index.html
package.json
postcss.config.js
public/_headers
public/_redirects
public/favicon.svg
public/manifest.webmanifest
public/offline.html
public/sw.js
scripts/audit-security.mjs
scripts/check-contrast.mjs
scripts/check-env.mjs
scripts/gen-headers.mjs
scripts/seed-owner.mjs
scripts/seed-products.mjs
scripts/verify-build.mjs
src/App.jsx
src/components/A11y.jsx
src/components/AnnouncementBanner.jsx
src/components/AppErrorBoundary.jsx
src/components/BackButton.jsx
src/components/CartDrawer.jsx
src/components/CompareChip.jsx
src/components/ComparePanel.jsx
src/components/CompareToggle.jsx
src/components/ErrorBoundary.jsx
src/components/FocusLabel.jsx
src/components/InfoPanel.jsx
src/components/LoadingScreen.jsx
src/components/Navbar.jsx
src/components/OfflineBanner.jsx
src/components/OnboardingHint.jsx
src/components/OwnerGuard.jsx
src/components/ProductActions.jsx
src/components/ProductOverlay.jsx
src/components/ProductViewer.jsx
src/components/SEO.jsx
src/components/ServicePanel.jsx
src/components/SettingsMenu.jsx
src/components/StoreHeader.jsx
src/components/Toaster.jsx
src/components/ZoneLabel.jsx
src/components/classic/ClassicProductSheet.jsx
src/components/owner/InstallBanner.jsx
src/components/owner/ProductForm.jsx
src/components/owner/ui.jsx
src/data/seed.js
src/hooks/useAmbient.js
src/hooks/useInstallPrompt.js
src/hooks/useOnline.js
src/hooks/useProductDeepLink.js
src/hooks/useStoreData.js
src/hooks/useViewport.js
src/index.css
src/lib/ambient.js
src/lib/cart.js
src/lib/format.js
src/lib/motion.js
src/lib/ownerData.js
src/lib/products.js
src/lib/pwa.js
src/lib/safeUrl.js
src/lib/supabase.js
src/lib/webgl.js
src/lib/whatsapp.js
src/main.jsx
src/pages/ClassicShop.jsx
src/pages/DevModels.jsx
src/pages/Home.jsx
src/pages/NotFound.jsx
src/pages/OwnerLogin.jsx
src/pages/OwnerPanel.jsx
src/pages/owner/Dashboard.jsx
src/pages/owner/HomeSettings.jsx
src/pages/owner/OwnerLayout.jsx
src/pages/owner/Products.jsx
src/pages/owner/Services.jsx
src/scenes/AccessoriesZone.jsx
src/scenes/CameraRig.jsx
src/scenes/CarouselItem.jsx
src/scenes/LaptopZone.jsx
src/scenes/Logo.jsx
src/scenes/MobileZone.jsx
src/scenes/Room.jsx
src/scenes/ServiceZone.jsx
src/scenes/Showroom.jsx
src/scenes/ZoneCarousel.jsx
src/scenes/ZoneSign.jsx
src/scenes/Zones.jsx
src/scenes/cameraPoses.js
src/scenes/carouselLayouts.js
src/scenes/models/DesktopSet.jsx
src/scenes/models/Headphones.jsx
src/scenes/models/Laptop.jsx
src/scenes/models/PowerBank.jsx
src/scenes/models/ProductModel.jsx
src/scenes/models/Smartphone.jsx
src/scenes/models/Smartwatch.jsx
src/scenes/models/colorway.js
src/scenes/models/dimensions.js
src/scenes/models/kit.js
src/scenes/models/screens.js
src/scenes/roomConfig.js
src/scenes/textures.js
src/store/authStore.js
src/store/cameraStore.js
src/store/carouselStore.js
src/store/cartStore.js
src/store/compareStore.js
src/store/selectionStore.js
src/store/serviceStore.js
src/store/toastStore.js
src/store/uiStore.js
supabase/schema.sql
supabase/step-7d.sql
supabase/step-8c.sql
tailwind.config.js
vercel.json
vite.config.js
public/icons/*.png, public/og-image.png
```

## Step 12: offers and discounts
- Run `supabase/step-12.sql` once in the Supabase SQL Editor (adds `offers` table and product `discount_type` / `discount_value`).
- Owner panel -> **Offers**: Diwali, Pongal, New Year or general offers with an uploaded banner image. Live offers (up to 4) stand near the store entrance in 3D and show in the Offers strip of the Classic Shop.
- Owner panel -> product editor -> **Discount** box: percent or rupees off, with a live MRP / sale price / savings calculator. Cart and WhatsApp use the sale price.

## Step 15: Classic Shop (Amazon / Flipkart style)
Phase 3 (tablet + desktop). Phones keep the Phase 1+2 layout; nothing in `src/scenes/*` changed.
- **md (768+)**: one-row header (logo, wide search with suggestion dropdown, Services, Cart, Settings) + category strip with hover panels (brands + top products; ArrowDown opens, Esc closes). Bottom nav hidden. Hero = carousel (2/3) + two tiles (more offers, else Top deals / Ask us). Product rows show 4 / 5 / 6 cards with arrow buttons. Grid 3 / 4 / 5 columns (md / lg / xl). Container `max-w-[1400px]`.
- **lg (1024+)**: sticky 260px filter sidebar (replaces the sheets), sort dropdown, breadcrumb. Product page in 3 columns: sticky gallery (vertical thumbnails, hover zoom, click = fullscreen), title / price / options / highlights, sticky buy box (price, stock, pickup, qty, Add to Cart, Buy Now on WhatsApp). Specs, description, similar products, services run full width.
- Footer: address, hours, call, directions, shop links, "Open the 3D store". Cart drawer stays a right-side panel from md.
- Keyboard: arrow keys in the search dropdown, category chips, hero, product rows and thumbnails; hover styles only on devices that hover.
- New files: `components/classic/{SearchBox,CategoryStrip,FilterSidebar,GalleryDesktop,Breadcrumb,ClassicFooter}.jsx`, `hooks/useMedia.js`.
- Check: `npm run build` and `npm run check:contrast`.
#   s u n - i n f o t e c h - v 1  
 