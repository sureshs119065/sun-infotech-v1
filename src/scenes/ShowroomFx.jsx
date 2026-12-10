import { EffectComposer, Bloom, ToneMapping, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

// Post-processing is HIGH tier only (desktop). Medium and low have no composer at all.
// - multisampling={0}: no MSAA render target; edges are cleaned by SMAA (one cheap pass) instead.
// - Bloom runs at half resolution (resolutionScale 0.5) with mipmap blur.
// quality: 0 low, 1 medium, 2 high.
export default function ShowroomFx({ quality = 0, mobile = false }) {
  const high = !mobile && quality >= 2
  if (!high) return null
  return (
    <EffectComposer multisampling={0} disableNormalPass>
      <Bloom mipmapBlur resolutionScale={0.5} intensity={0.5} luminanceThreshold={1.5} luminanceSmoothing={0.2} radius={0.7} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}
