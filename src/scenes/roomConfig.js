// Shared room dimensions (metres). Zones in step 2B/2C position themselves against these.
export const ROOM = { width: 14, depth: 14, height: 4.2 }
export const SKIRTING = { height: 0.14, thickness: 0.035 }
export const COLORS = {
  offwhite: '#F5F3EF',
  beige: '#D9D3C7',
  wood: '#A67C52',
  black: '#111111',
  green: '#16A34A',
}

/* ---------------- Zones (step 2B) ----------------
   Each zone is built in its own local frame: origin on the floor at the wall, +z points into the room.
   `position` + `rotationY` place that frame in the room. Camera step (3A) reuses `focus` / `lookAt`
   (world coordinates). */
const HW = ROOM.width / 2
const HD = ROOM.depth / 2

export const ZONES = {
  laptops: { position: [0, 0, -HD], rotationY: 0, lookAt: [0, 1.3, -HD + 0.8], distance: 4.6 },
  mobiles: { position: [-HW, 0, -2.2], rotationY: Math.PI / 2, lookAt: [-HW + 0.4, 1.8, -2.2], distance: 3.8 },
  accessories: { position: [HW, 0, -2.2], rotationY: -Math.PI / 2, lookAt: [HW - 0.4, 1.6, -2.2], distance: 3.8 },
  services: { position: [0, 0, HD], rotationY: Math.PI, lookAt: [0, 1.3, HD - 0.8], distance: 4.6 },
}

export const ZONE_DEFAULTS = {
  labels: {
    laptops: 'LAPTOPS & DESKTOPS',
    mobiles: 'MOBILES',
    accessories: 'ACCESSORIES',
    services: 'REPAIR & SERVICES',
  },
  visible: { laptops: true, mobiles: true, accessories: true, services: true },
}

// Zone 1: floating oak table (zone-local metres). Step 4C places products using these.
export const LAPTOP_TABLE = { width: 5.4, depth: 1.0, topY: 0.94, centerZ: 0.62 }

// Zone 2: 3x3 phone grid on floating shelves (zone-local). row 0 = top shelf, col 0 = left.
export const MOBILE_NICHE = { width: 3.8, height: 2.8, bottom: 0.45, depth: 0.5, board: 0.12 }
export const MOBILE_SHELF_Y = [2.55, 1.8, 1.05] // shelf top surface, top to bottom
export const MOBILE_COL_X = [-1.1, 0, 1.1]
export const mobileSlot = (row, col) => [MOBILE_COL_X[col], MOBILE_SHELF_Y[row], 0.24]

// Zone 3: cubby unit + wall hooks (zone-local). Step 4C places accessories with cubbySlot / hookSlot.
export const ACC_UNIT = { width: 3.8, height: 1.9, depth: 0.42, board: 0.04, cols: 4, rows: 3, bottom: 0.12 }
export const ACC_HOOKS = { count: 8, y: 2.55, width: 3.2 }
// Bottom-centre of a cubby cell (row 0 = top). Items stand on this point.
export const cubbySlot = (row, col) => {
  const { width, height, board, cols, rows, bottom, depth } = ACC_UNIT
  const cw = (width - board * (cols + 1)) / cols
  const ch = (height - board * (rows + 1)) / rows
  return [
    -width / 2 + board + cw / 2 + col * (cw + board),
    bottom + board + (rows - 1 - row) * (ch + board),
    depth / 2,
  ]
}
export const hookSlot = (i) => {
  const { count, y, width } = ACC_HOOKS
  return [-width / 2 + (width / (count - 1)) * i, y, 0.16]
}

// Zone 4: service desk (zone-local)
export const SERVICE_DESK = { width: 3.8, depth: 0.8, topY: 1.05, centerZ: 1.25 }

/* ---------------- Player (Part 2) ----------------
   World-space rectangles the customer cannot walk into: [minX, minZ, maxX, maxZ] (metres). */
export const PLAYER_BOUNDS = 6.5
export const PLAYER_RADIUS = 0.28
export const COLLIDERS = [
  [-3.4, -7, 3.4, -5.8], // laptop table + back panel
  [-7, -4.2, -6.2, -0.2], // mobile niche + shelves
  [6.2, -4.2, 7, -0.2], // accessory cubbies
  [-2.1, 5.3, 2.1, 7], // service desk
]
// Where the customer stands to browse each zone (heading = facing angle, forward = (-sin h, -cos h))
export const ZONE_STANDS = {
  laptops: { x: 0, z: -4.6, heading: 0 },
  mobiles: { x: -5.4, z: -2.2, heading: Math.PI / 2 },
  accessories: { x: 5.4, z: -2.2, heading: -Math.PI / 2 },
  services: { x: 0, z: 4.4, heading: Math.PI },
}
export const ENTRANCE = { x: 0, z: 1.8, heading: 0 }

// Shared by look-drag and click suppression (px): a pointer that moved further than this is a drag, not a tap
export const DRAG_THRESHOLD = 6

// Accent colour per zone (signs, floor pools and decals, pedestals, minimap)
export const ZONE_ACCENT = { laptops: '#22D3EE', mobiles: '#FF3D81', accessories: '#FFB020', services: '#22C55E' }

// Where walking customers stop to look (world metres). face = Human yaw (0 looks toward +z).
export const BROWSE_SPOTS = [
  { x: 0.2, z: -5.1, face: Math.PI, pose: 'browse' }, // laptops
  { x: 2.2, z: -5.1, face: Math.PI, pose: 'look' },
  { x: -5.6, z: -1.2, face: -Math.PI / 2, pose: 'browse' }, // mobiles
  { x: -5.6, z: -2.4, face: -Math.PI / 2, pose: 'look' },
  { x: 5.6, z: -2.2, face: Math.PI / 2, pose: 'browse' }, // accessories
  { x: 5.6, z: -3.4, face: Math.PI / 2, pose: 'look' },
  { x: -0.9, z: 4.6, face: 0, pose: 'look' }, // service counter
]
