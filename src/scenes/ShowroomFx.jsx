import { useMemo } from 'react'
import * as THREE from 'three'
import { MeshReflectorMaterial } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { ROOM } from './roomConfig'

// World-space spot positions and targets, one per zone (derived from ZONES in roomConfig).
const SPOTS = [
  { pos: [0, 3.9, -5.4], target: [0, 0.95, -6.4] }, // laptops table
  { pos: [-5.1, 3.9, -2.2], target: [-6.7, 1.5, -2.2] }, // mobile shelves
  { pos: [5.1, 3.9, -2.2], target: [6.7, 1.5, -2.2] }, // accessories unit
  { pos: [0, 3.9, 5.0], target: [0, 1.0, 6.3] }, // service counter
]

function ZoneSpot({ pos, target }) {
  const obj = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(...target)
    return o
  }, [target])
  return (
    <>
      <primitive object={obj} />
      <spotLight
        position={pos}
        target={obj}
        color="#FFD9A8"
        intensity={55}
        angle={0.62}
        penumbra={0.85}
        distance={9}
        decay={2}
      />
    </>
  )
}

// Semi-transparent mirror layer on top of the concrete floor: the texture stays visible underneath.
function ReflectiveFloor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
      <planeGeometry args={[ROOM.width, ROOM.depth]} />
      <MeshReflectorMaterial
        color="#D8CFBF"
        transparent
        opacity={0.55}
        depthWrite={false}
        resolution={512}
        blur={[400, 140]}
        mixBlur={1}
        mixStrength={0.9}
        mirror={0.6}
        roughness={0.85}
        metalness={0.1}
        depthScale={0.5}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.4}
      />
    </mesh>
  )
}

// quality: 0 low, 1 medium, 2 high. Phones and low tiers get none of this.
export default function ShowroomFx({ quality = 0, mobile = false }) {
  const spots = !mobile && quality >= 1
  const high = !mobile && quality >= 2
  return (
    <>
      {spots && SPOTS.map((s, i) => <ZoneSpot key={i} {...s} />)}
      {high && <ReflectiveFloor />}
      {high && (
        <EffectComposer multisampling={4} disableNormalPass>
          <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.5} luminanceSmoothing={0.2} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </>
  )
}
