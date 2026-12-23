import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, ToneMapping, SMAA } from '@react-three/postprocessing'
import { Frustum, Matrix4 } from 'three'
import { SelectiveBloomEffect, ToneMappingMode } from 'postprocessing'

/* Post-processing is HIGH tier only (desktop). Medium and low have no composer at all.
   Bloom is selective: only meshes whose material has userData.bloom (product screens, service board),
   so LED strips and signs do not glow. It costs one extra depth pass. */
const frustum = new Frustum()
const viewProj = new Matrix4()
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true }

function ScreenBloom() {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const effect = useMemo(() => {
    const e = new SelectiveBloomEffect(scene, camera, {
      mipmapBlur: true,
      intensity: 0.45,
      radius: 0.6,
      luminanceThreshold: 0.05,
      luminanceSmoothing: 0.2,
      resolutionScale: 0.5,
    })
    e.ignoreBackground = true
    // the bloom passes (one of them redraws the scene) only run while a screen is in view
    const update = e.update.bind(e)
    e.live = true
    e.update = (...args) => { if (e.live) update(...args) }
    return e
  }, [scene, camera])

  // Products load and change while you walk, so the list of screens is refreshed once a second.
  useEffect(() => {
    const found = effect.screens = []
    const collect = () => {
      found.length = 0
      scene.traverse((o) => { if (o.isMesh && o.material.userData?.bloom) found.push(o) })
      effect.selection.set(found)
    }
    collect()
    const id = setInterval(collect, 1000)
    return () => { clearInterval(id); effect.selection.clear() }
  }, [scene, effect])

  useFrame(() => {
    frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const list = effect.screens || []
    let live = false
    for (let i = 0; i < list.length && !live; i++) live = shown(list[i]) && frustum.intersectsObject(list[i])
    effect.live = live
    effect.blendMode.opacity.value = live ? 1 : 0
  })

  useEffect(() => () => effect.dispose(), [effect])
  return <primitive object={effect} dispose={null} />
}

// quality: 0 low, 1 medium, 2 high.
export default function ShowroomFx({ quality = 0 }) {
  if (quality < 2) return null
  return (
    <EffectComposer multisampling={0} disableNormalPass>
      <ScreenBloom />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  )
}
