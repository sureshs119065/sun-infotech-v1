// Offline fallback data (also used by scripts/seed-products.mjs).
// Prices are INR. Variant shape: { label, price } where price is the ABSOLUTE price of that option.
// Accessories carry specs.type = 'headphones' | 'smartwatch' | 'powerbank' (used by ProductModel).

const T0 = Date.parse('2025-01-01T00:00:00Z')
let n = 0
const make = (prefix, p) => ({
  id: `seed-${prefix}-${String(++n).padStart(2, '0')}`,
  category: p.category,
  brand: p.brand,
  name: p.name,
  price: p.variants?.[0]?.price ?? p.price,
  colorway: p.colorway,
  specs: p.specs || {},
  variants: p.variants || [],
  images: [],
  model_url: null,
  stock: p.stock,
  featured: Boolean(p.featured),
  // step 15 optional fields: empty here, the owner fills them in. The shop hides empty fields.
  description: p.description || null,
  highlights: p.highlights || [],
  rating: p.rating ?? null,
  rating_count: p.rating_count ?? null,
  warranty: p.warranty || null,
  tags: p.tags || [],
  created_at: new Date(T0 + n * 3600_000).toISOString(),
})
const v = (...pairs) => pairs.map(([label, price]) => ({ label, price }))

/* ---------------- Laptops & desktops (12) ---------------- */
export const laptops = [
  { category: 'laptop', brand: 'Apple', name: 'Apple MacBook Air 13 M3', colorway: 'Midnight', stock: 8, featured: true,
    specs: { Chip: 'Apple M3', Display: '13.6" Liquid Retina', Battery: 'Up to 18 hrs', Weight: '1.24 kg' },
    variants: v(['8GB / 256GB', 114900], ['16GB / 512GB', 144900], ['24GB / 1TB', 184900]) },
  { category: 'laptop', brand: 'Apple', name: 'Apple MacBook Pro 14 M3', colorway: 'Space Black', stock: 4, featured: true,
    specs: { Chip: 'Apple M3', Display: '14.2" Liquid Retina XDR', Battery: 'Up to 22 hrs', Weight: '1.55 kg' },
    variants: v(['8GB / 512GB', 169900], ['16GB / 1TB', 209900], ['24GB / 1TB', 239900]) },
  { category: 'laptop', brand: 'Dell', name: 'Dell XPS 13 9340', colorway: 'Platinum', stock: 5,
    specs: { CPU: 'Intel Core Ultra 7', Display: '13.4" FHD+', Battery: 'Up to 14 hrs', Weight: '1.19 kg' },
    variants: v(['16GB / 512GB', 124990], ['16GB / 1TB', 139990], ['32GB / 1TB', 159990]) },
  { category: 'laptop', brand: 'Dell', name: 'Dell Inspiron 15 3530', colorway: 'Carbon Black', stock: 12,
    specs: { CPU: 'Intel Core i5 13th Gen', Display: '15.6" FHD 120Hz', Battery: 'Up to 9 hrs', Weight: '1.65 kg' },
    variants: v(['8GB / 512GB', 54990], ['16GB / 512GB', 62990], ['16GB / 1TB', 69990]) },
  { category: 'laptop', brand: 'HP', name: 'HP Pavilion 15', colorway: 'Natural Silver', stock: 9,
    specs: { CPU: 'AMD Ryzen 5 7530U', Display: '15.6" FHD IPS', Battery: 'Up to 10 hrs', Weight: '1.74 kg' },
    variants: v(['8GB / 512GB', 52990], ['16GB / 512GB', 59990], ['16GB / 1TB', 66990]) },
  { category: 'laptop', brand: 'HP', name: 'HP Spectre x360 14', colorway: 'Nightfall Black', stock: 2,
    specs: { CPU: 'Intel Core Ultra 7', Display: '14" 2.8K OLED touch', Battery: 'Up to 17 hrs', Weight: '1.4 kg' },
    variants: v(['16GB / 512GB', 149990], ['16GB / 1TB', 164990], ['32GB / 1TB', 184990]) },
  { category: 'laptop', brand: 'Lenovo', name: 'Lenovo ThinkPad E14 Gen 5', colorway: 'Graphite Black', stock: 7,
    specs: { CPU: 'Intel Core i5-1335U', Display: '14" FHD IPS', Battery: 'Up to 12 hrs', Weight: '1.41 kg' },
    variants: v(['8GB / 256GB', 58990], ['16GB / 512GB', 69990], ['32GB / 1TB', 89990]) },
  { category: 'laptop', brand: 'Lenovo', name: 'Lenovo IdeaPad Slim 5', colorway: 'Cloud Grey', stock: 0,
    specs: { CPU: 'AMD Ryzen 7 7730U', Display: '14" WUXGA OLED', Battery: 'Up to 12 hrs', Weight: '1.46 kg' },
    variants: v(['16GB / 512GB', 64990], ['16GB / 1TB', 72990]) },
  { category: 'laptop', brand: 'ASUS', name: 'ASUS ROG Zephyrus G14', colorway: 'Eclipse Gray', stock: 3, featured: true,
    specs: { CPU: 'AMD Ryzen 9 8945HS', GPU: 'RTX 4060 8GB', Display: '14" 2.8K OLED 120Hz', Weight: '1.5 kg' },
    variants: v(['16GB / 512GB', 154990], ['16GB / 1TB', 169990], ['32GB / 1TB', 189990]) },
  { category: 'desktop', brand: 'Apple', name: 'Apple iMac 24 M3', colorway: 'Blue', stock: 3,
    specs: { Chip: 'Apple M3', Display: '24" 4.5K Retina', Camera: '1080p FaceTime HD', Ports: '2x Thunderbolt / USB 4' },
    variants: v(['8GB / 256GB', 134900], ['8GB / 512GB', 154900], ['16GB / 512GB', 174900]) },
  { category: 'desktop', brand: 'HP', name: 'HP All-in-One 24', colorway: 'Shell White', stock: 6,
    specs: { CPU: 'Intel Core i5-1235U', Display: '23.8" FHD touch', Camera: '5MP', Ports: '4x USB' },
    variants: v(['8GB / 512GB', 62990], ['16GB / 512GB', 69990], ['16GB / 1TB', 76990]) },
  { category: 'desktop', brand: 'Sun Infotech', name: 'Sun Infotech Gaming Tower', colorway: 'Black / Green RGB', stock: 5,
    specs: { CPU: 'Ryzen 5 7600', GPU: 'RTX 4060 8GB', PSU: '650W 80+ Bronze', Case: 'Mid tower, tempered glass' },
    variants: v(['16GB / 512GB', 84990], ['32GB / 1TB', 99990], ['32GB / 2TB', 112990]) },
].map((p) => make('lap', p))

/* ---------------- Phones (12) ---------------- */
export const phones = [
  { brand: 'Apple', name: 'Apple iPhone 15', colorway: 'Pink', stock: 10, featured: true,
    specs: { Display: '6.1" Super Retina XDR', Chip: 'A16 Bionic', Camera: '48MP main', Battery: '3349 mAh' },
    variants: v(['128GB', 69900], ['256GB', 79900], ['512GB', 99900]) },
  { brand: 'Apple', name: 'Apple iPhone 15 Pro', colorway: 'Natural Titanium', stock: 6, featured: true,
    specs: { Display: '6.1" ProMotion 120Hz', Chip: 'A17 Pro', Camera: '48MP + 3x tele', Battery: '3274 mAh' },
    variants: v(['128GB', 129900], ['256GB', 139900], ['512GB', 159900], ['1TB', 179900]) },
  { brand: 'Apple', name: 'Apple iPhone 14', colorway: 'Midnight', stock: 7,
    specs: { Display: '6.1" Super Retina XDR', Chip: 'A15 Bionic', Camera: '12MP dual', Battery: '3279 mAh' },
    variants: v(['128GB', 59900], ['256GB', 69900], ['512GB', 89900]) },
  { brand: 'Samsung', name: 'Samsung Galaxy S24', colorway: 'Onyx Black', stock: 8,
    specs: { Display: '6.2" Dynamic AMOLED 120Hz', Chip: 'Exynos 2400', Camera: '50MP triple', Battery: '4000 mAh' },
    variants: v(['128GB', 74999], ['256GB', 79999], ['512GB', 89999]) },
  { brand: 'Samsung', name: 'Samsung Galaxy S24 Ultra', colorway: 'Titanium Gray', stock: 3, featured: true,
    specs: { Display: '6.8" QHD+ AMOLED', Chip: 'Snapdragon 8 Gen 3', Camera: '200MP + 5x tele', Battery: '5000 mAh' },
    variants: v(['256GB', 129999], ['512GB', 139999], ['1TB', 159999]) },
  { brand: 'Samsung', name: 'Samsung Galaxy A55 5G', colorway: 'Awesome Iceblue', stock: 14,
    specs: { Display: '6.6" Super AMOLED 120Hz', Chip: 'Exynos 1480', Camera: '50MP OIS', Battery: '5000 mAh' },
    variants: v(['128GB', 39999], ['256GB', 44999]) },
  { brand: 'Google', name: 'Google Pixel 8', colorway: 'Obsidian', stock: 5,
    specs: { Display: '6.2" Actua OLED 120Hz', Chip: 'Tensor G3', Camera: '50MP + 12MP', Battery: '4575 mAh' },
    variants: v(['128GB', 75999], ['256GB', 82999]) },
  { brand: 'Google', name: 'Google Pixel 8a', colorway: 'Bay Blue', stock: 0,
    specs: { Display: '6.1" OLED 120Hz', Chip: 'Tensor G3', Camera: '64MP + 13MP', Battery: '4492 mAh' },
    variants: v(['128GB', 52999], ['256GB', 59999]) },
  { brand: 'OnePlus', name: 'OnePlus 12', colorway: 'Flowy Emerald', stock: 6,
    specs: { Display: '6.82" LTPO AMOLED 120Hz', Chip: 'Snapdragon 8 Gen 3', Camera: '50MP Hasselblad', Battery: '5400 mAh, 100W' },
    variants: v(['256GB', 64999], ['512GB', 69999]) },
  { brand: 'Xiaomi', name: 'Xiaomi 14', colorway: 'Jade Green', stock: 4,
    specs: { Display: '6.36" AMOLED 120Hz', Chip: 'Snapdragon 8 Gen 3', Camera: '50MP Leica', Battery: '4610 mAh, 90W' },
    variants: v(['256GB', 69999], ['512GB', 74999]) },
  { brand: 'Redmi', name: 'Redmi Note 13 Pro+ 5G', colorway: 'Fusion Purple', stock: 18,
    specs: { Display: '6.67" AMOLED 120Hz', Chip: 'Dimensity 7200 Ultra', Camera: '200MP OIS', Battery: '5000 mAh, 120W' },
    variants: v(['128GB', 31999], ['256GB', 33999], ['512GB', 36999]) },
  { brand: 'Nothing', name: 'Nothing Phone (2)', colorway: 'White', stock: 2,
    specs: { Display: '6.7" LTPO OLED 120Hz', Chip: 'Snapdragon 8+ Gen 1', Camera: '50MP dual', Battery: '4700 mAh' },
    variants: v(['128GB', 39999], ['256GB', 44999], ['512GB', 49999]) },
].map((p) => make('ph', { ...p, category: 'phone' }))

/* ---------------- Accessories (9) ---------------- */
export const accessories = [
  { brand: 'Apple', name: 'Apple AirPods Max', colorway: 'Space Gray', price: 59900, stock: 4, specs: { type: 'headphones', Type: 'Over-ear ANC', Battery: '20 hrs', Connectivity: 'Bluetooth 5.0' } },
  { brand: 'Sony', name: 'Sony WH-1000XM5', colorway: 'Black', price: 29990, stock: 9, featured: true, specs: { type: 'headphones', Type: 'Over-ear ANC', Battery: '30 hrs', Connectivity: 'Bluetooth 5.2' } },
  { brand: 'JBL', name: 'JBL Tune 770NC', colorway: 'Blue', price: 6999, stock: 15, specs: { type: 'headphones', Type: 'Over-ear ANC', Battery: '70 hrs', Connectivity: 'Bluetooth 5.3' } },
  { brand: 'Apple', name: 'Apple Watch Series 9 (45mm)', colorway: 'Midnight', price: 44900, stock: 6, specs: { type: 'smartwatch', Display: 'Always-on Retina', Chip: 'S9 SiP', Battery: '18 hrs' } },
  { brand: 'Samsung', name: 'Samsung Galaxy Watch6', colorway: 'Graphite', price: 25999, stock: 7, specs: { type: 'smartwatch', Display: '1.5" Super AMOLED', OS: 'Wear OS 4', Battery: '40 hrs' } },
  { brand: 'Noise', name: 'Noise ColorFit Pro 5', colorway: 'Jet Black', price: 3999, stock: 20, specs: { type: 'smartwatch', Display: '1.85" AMOLED', Calling: 'Bluetooth calling', Battery: '7 days' } },
  { brand: 'Anker', name: 'Anker 737 Power Bank 24000mAh', colorway: 'Black', price: 12999, stock: 8, specs: { type: 'powerbank', Capacity: '24000 mAh', Output: '140W PD 3.1', Ports: '2x USB-C, 1x USB-A' } },
  { brand: 'Mi', name: 'Mi Power Bank 3i 20000mAh', colorway: 'Midnight Black', price: 2199, stock: 25, specs: { type: 'powerbank', Capacity: '20000 mAh', Output: '18W fast charge', Ports: '2x USB-A, 1x USB-C' } },
  { brand: 'Ambrane', name: 'Ambrane Stylo 10000mAh', colorway: 'White', price: 1099, stock: 1, specs: { type: 'powerbank', Capacity: '10000 mAh', Output: '20W PD', Ports: '1x USB-C, 1x USB-A' } },
].map((p) => make('acc', { ...p, category: 'accessory' }))

export const products = [...laptops, ...phones, ...accessories]

/* ---------------- Services (6) ---------------- */
export const services = [
  { name: 'Screen Replacement', description: 'Cracked or faulty display replaced for phones and laptops with quality panels.', price_from: 1499, duration: '1 to 2 hours' },
  { name: 'Battery Replacement', description: 'New battery fitted and tested for phones and laptops, restores all-day power.', price_from: 999, duration: '30 to 60 mins' },
  { name: 'Laptop Repair', description: 'Keyboard, hinge, charging port, motherboard and overheating fixes.', price_from: 799, duration: '1 to 3 days' },
  { name: 'OS Install', description: 'Clean Windows, macOS or Linux install with drivers and essential apps.', price_from: 499, duration: '1 to 2 hours' },
  { name: 'Data Recovery', description: 'Recover files from dead, formatted or corrupted drives and phones.', price_from: 1999, duration: '2 to 5 days' },
  { name: 'Virus Removal', description: 'Malware cleanup, system tune-up and security software setup.', price_from: 399, duration: '1 to 2 hours' },
].map((s, i) => ({
  id: `seed-svc-${i + 1}`,
  ...s,
  sort_order: i + 1,
  active: true,
  created_at: new Date(T0 + i * 3600_000).toISOString(),
}))

/* ---------------- Demo offers (shown only without a backend) ---------------- */
export const offers = [
  { kind: 'diwali', title: 'Diwali Dhamaka', subtitle: 'Laptops, phones and accessories at festival prices.', badge: 'UP TO 20% OFF' },
  { kind: 'general', title: 'Free Diagnosis', subtitle: 'Bring any device for a free check-up this month.', badge: 'FREE CHECK' },
].map((o, i) => ({
  id: `seed-offer-${i + 1}`,
  ...o,
  image_url: null,
  starts_on: null,
  ends_on: null,
  active: true,
  sort_order: i + 1,
  created_at: new Date(T0 + i * 3600_000).toISOString(),
}))

/* ---------------- Default store settings ---------------- */
export const settings = {
  id: 1,
  store_name: 'Sun Infotech',
  address: '12 Main Road, Avinashi, Tamil Nadu',
  hours: 'Mon-Sat 10:00 AM - 8:00 PM',
  phone: '+91 98765 43210',
  whatsapp: '',
  maps_url: 'https://maps.google.com',
  announcement: 'Free diagnosis on all repairs this month',
  hero_title: 'Computers, Phones & Repairs',
  hero_subtitle: 'Walk through our store, pick your device, finish on WhatsApp.',
  featured_product_ids: [],
  zone_labels: {
    laptops: 'LAPTOPS & DESKTOPS',
    mobiles: 'MOBILES',
    accessories: 'ACCESSORIES',
    services: 'REPAIR & SERVICES',
  },
  zones_visible: { laptops: true, mobiles: true, accessories: true, services: true },
}

export default { products, services, settings, offers }
