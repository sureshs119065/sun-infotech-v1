import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

// Procedural wood grain (no image downloads). tone: 'oak' | 'walnut'
const TONES = {
  oak: { base: [196, 156, 108], dark: [150, 108, 66] },
  walnut: { base: [150, 104, 66], dark: [104, 66, 38] },
}

function makeWood(tone, horizontal = true) {
  const { base, dark } = TONES[tone]
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = `rgb(${base})`
  g.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256
    const a = 0.05 + Math.random() * 0.13
    g.strokeStyle = `rgba(${dark[0]},${dark[1]},${dark[2]},${a})`
    g.lineWidth = 0.6 + Math.random() * 2
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= 512; x += 64) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.2)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (!horizontal) t.rotation = Math.PI / 2
  return t
}

export function useWoodTexture(tone = 'oak', repeat = [2, 1]) {
  const tex = useMemo(() => {
    const t = makeWood(tone)
    t.repeat.set(...repeat)
    return t
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tone])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}
