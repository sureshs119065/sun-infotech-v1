import { Environment, Lightformer } from '@react-three/drei'

// Offline environment (no HDR download): soft neutral-white shapes rendered into a small cube map ONCE.
// The eight ceiling rectangles sit where the LED panels are in room.glb, so reflections match the room.
const PANELS = [-4.8, -1.8, 1.8, 4.8].flatMap((x) => [-2.7, 2.7].map((z) => [x, z]))

export default function LocalEnv({ intensity = 0.6, resolution = 128 }) {
  return (
    <Environment frames={1} resolution={resolution} environmentIntensity={intensity} background={false}>
      <color attach="background" args={['#77787a']} />
      {PANELS.map(([x, z]) => (
        <Lightformer key={`${x}${z}`} form="rect" intensity={3} color="#F8FAFF" position={[x, 4.1, z]} rotation-x={Math.PI / 2} scale={[1.2, 0.6, 1]} />
      ))}
      {/* broad, weak wall bounce */}
      <Lightformer form="rect" intensity={0.7} color="#F6F6F4" position={[-7, 2, 0]} rotation-y={Math.PI / 2} scale={[11, 3, 1]} />
      <Lightformer form="rect" intensity={0.7} color="#F6F6F4" position={[7, 2, 0]} rotation-y={-Math.PI / 2} scale={[11, 3, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#F6F6F4" position={[0, 2, 7]} rotation-y={Math.PI} scale={[11, 3, 1]} />
    </Environment>
  )
}
