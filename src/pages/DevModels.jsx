import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Environment, OrbitControls, ContactShadows } from '@react-three/drei'
import ProductModel from '../scenes/models/ProductModel'
import { products } from '../data/seed'
import { modelKind } from '../scenes/models/dimensions'

/* Dev-only model gallery at /dev/models (not routed in production builds).
   Shows every seed product with its procedural model so colours and proportions can be checked. */
const GROUPS = {
  Computers: { filter: (p) => p.category === 'laptop' || p.category === 'desktop', gap: 0.95, cols: 4 },
  Phones: { filter: (p) => p.category === 'phone', gap: 0.14, cols: 6 },
  Accessories: { filter: (p) => p.category === 'accessory', gap: 0.24, cols: 5 },
}

export default function DevModels() {
  const [group, setGroup] = useState('Computers')
  const { filter, gap, cols } = GROUPS[group]
  const list = products.filter(filter)
  const rows = Math.ceil(list.length / cols)
  const width = cols * gap

  return (
    <div className="fixed inset-0 bg-offwhite" style={{ height: '100dvh' }}>
      <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 40, position: [0, width * 0.45, width * 1.15], near: 0.05, far: 50 }} key={group}>
        <color attach="background" args={['#F5F3EF']} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 5, 4]} intensity={2} castShadow />
        <Suspense fallback={null}>
          <Environment preset="apartment" environmentIntensity={0.5} />
        </Suspense>
        {list.map((p, i) => {
          const r = Math.floor(i / cols)
          const c = i % cols
          const x = (c - (cols - 1) / 2) * gap
          const z = (r - (rows - 1) / 2) * gap * 1.2
          return <ProductModel key={p.id} product={p} position={[x, 0, z]} />
        })}
        <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={width * 2} blur={2.4} far={1.2} />
        <OrbitControls target={[0, 0.1, 0]} maxPolarAngle={Math.PI / 2.05} />
      </Canvas>
      <div className="fixed left-1/2 -translate-x-1/2 flex gap-2 rounded-pill bg-white/70 backdrop-blur px-2 py-2 shadow-glass" style={{ bottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
        {Object.keys(GROUPS).map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`min-h-tap px-4 rounded-pill text-sm font-semibold ${g === group ? 'bg-ink text-white' : 'text-ink'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <p className="fixed top-3 left-3 text-xs text-ink/70">
        {list.length} models · kinds: {[...new Set(list.map(modelKind))].join(', ')}
      </p>
    </div>
  )
}
