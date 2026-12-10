import { Suspense, useMemo } from 'react'
import * as THREE from 'three'
import { Center, Text3D } from '@react-three/drei'
import font from 'three/examples/fonts/helvetiker_bold.typeface.json'
import { COLORS } from './roomConfig'

/* Wall-mounted Sun Infotech logo: extruded chevron mark + 3D text (bundled font, no CDN).
   Zone-local; sits flush on the wall. */
function Chevron() {
  const geo = useMemo(() => {
    const mk = (x) => {
      const s = new THREE.Shape()
      s.moveTo(x, 0)
      s.lineTo(x + 0.17, 0)
      s.lineTo(x + 0.4, 0.27)
      s.lineTo(x + 0.17, 0.54)
      s.lineTo(x, 0.54)
      s.lineTo(x + 0.23, 0.27)
      s.closePath()
      return s
    }
    const g = new THREE.ExtrudeGeometry([mk(0), mk(0.3)], { depth: 0.06, bevelEnabled: false })
    g.translate(0, -0.27, 0)
    return g
  }, [])
  return (
    <mesh geometry={geo} castShadow>
      <meshStandardMaterial color={COLORS.wood} roughness={0.5} />
    </mesh>
  )
}

export default function Logo({ position = [0, 3.7, 0.03], text = 'SUN INFOTECH' }) {
  return (
    <group name="dynamic" position={position}>
      <Center>
        <group>
          <Chevron />
          <Suspense fallback={null}>
            <Text3D
              font={font}
              size={0.36}
              height={0.06}
              curveSegments={6}
              bevelEnabled={false}
              letterSpacing={0.03}
              position={[0.95, -0.18, 0]}
              castShadow
            >
              {text}
              <meshStandardMaterial color={COLORS.black} roughness={0.5} />
            </Text3D>
          </Suspense>
        </group>
      </Center>
    </group>
  )
}
