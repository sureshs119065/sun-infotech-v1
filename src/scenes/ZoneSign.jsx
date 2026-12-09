import { Suspense } from 'react'
import { RoundedBox, Text } from '@react-three/drei'
import ErrorBoundary from '../components/ErrorBoundary'
import { ROOM, COLORS } from './roomConfig'

/* Overhead sign hung from the ceiling on two rods. Zone-local coordinates.
   Text is large relative to the board so it stays readable at 360px. */
export default function ZoneSign({ label, position = [0, 3.7, 0.5], minWidth = 2.4, wall = false }) {
  const width = Math.max(minWidth, label.length * 0.27 + 0.9)
  const height = 0.62
  const rod = Math.max(0.05, ROOM.height - (position[1] + height / 2))
  return (
    <group position={position}>
      <RoundedBox args={[width, height, 0.1]} radius={0.05} smoothness={3} castShadow>
        <meshStandardMaterial color={COLORS.black} roughness={0.45} />
      </RoundedBox>
      {!wall && [-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 - 0.25), height / 2 + rod / 2, 0]}>
          <cylinderGeometry args={[0.012, 0.012, rod, 6]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.5} />
        </mesh>
      ))}
      <ErrorBoundary>
        <Suspense fallback={null}>
          <Text
            position={[0, 0, 0.056]}
            fontSize={0.34}
            letterSpacing={0.08}
            maxWidth={width - 0.3}
            color="#F5F3EF"
            anchorX="center"
            anchorY="middle"
          >
            {label}
          </Text>
        </Suspense>
      </ErrorBoundary>
    </group>
  )
}
