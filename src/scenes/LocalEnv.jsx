import { Environment, Lightformer } from '@react-three/drei'

// Local, offline environment (replaces the CDN HDR "apartment" preset): a few emissive Lightformers rendered
// into a small cube map ONCE (frames={1}). No network request, no per-frame cost.
export default function LocalEnv({ intensity = 0.7, resolution = 128 }) {
  return (
    <Environment frames={1} resolution={resolution} environmentIntensity={intensity} background={false}>
      <color attach="background" args={['#6f675c']} />
      {/* ceiling strips (match the two emissive strips in Room.jsx) */}
      <Lightformer form="rect" intensity={3} color="#FFF2DC" position={[0, 4, -3]} rotation-x={Math.PI / 2} scale={[9, 0.8, 1]} />
      <Lightformer form="rect" intensity={3} color="#FFF2DC" position={[0, 4, 2.5]} rotation-x={Math.PI / 2} scale={[9, 0.8, 1]} />
      {/* soft wall bounce, warm one side and neutral the other */}
      <Lightformer form="rect" intensity={0.9} color="#FFE9D2" position={[-7, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={0.9} color="#F2F6FF" position={[7, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 3, 1]} />
      <Lightformer form="rect" intensity={0.6} color="#FFF6EA" position={[0, 2, 7]} rotation-y={Math.PI} scale={[10, 3, 1]} />
    </Environment>
  )
}
