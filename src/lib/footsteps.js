/* Soft footstep tick (WebAudio, generated, no files). Only called while the "Footstep sound" setting is on.
   Short low-passed noise burst, alternating pitch per foot, very quiet. Silent if audio is unavailable. */
let ctx = null
let buf = null
let foot = 0

function init() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return false
  ctx = new AC()
  const len = Math.floor(ctx.sampleRate * 0.07)
  buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  return true
}

export function footstep(run = false) {
  try {
    if (!ctx && !init()) return
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    if (ctx.state !== 'running') return
    const src = ctx.createBufferSource()
    src.buffer = buf
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = (foot ^= 1) ? 520 : 440
    const g = ctx.createGain()
    g.gain.value = run ? 0.16 : 0.11
    src.connect(lp).connect(g).connect(ctx.destination)
    src.start()
  } catch {
    /* ignore */
  }
}
