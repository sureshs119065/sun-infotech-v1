/* Ambient store sound, generated with WebAudio (no files to download): a soft low "room tone"
   (filtered brown noise) plus a very quiet two-note pad that slowly breathes. Starts only from
   a tap on the sound switch and fades in and out. */
let ctx = null
let master = null
let stopTimer = null
const LEVEL = 0.22

function build() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return false
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  // Room tone: brown noise through a low-pass filter
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 380
  const ng = ctx.createGain()
  ng.gain.value = 0.55
  noise.connect(lp).connect(ng).connect(master)
  noise.start()

  // Pad: two detuned sines, gain modulated by slow LFOs
  ;[220, 329.63].forEach((f, i) => {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    o.detune.value = i ? 6 : -6
    const g = ctx.createGain()
    g.gain.value = 0.025
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07 + i * 0.03
    const lg = ctx.createGain()
    lg.gain.value = 0.018
    lfo.connect(lg).connect(g.gain)
    o.connect(g).connect(master)
    o.start()
    lfo.start()
  })
  return true
}

export async function startAmbient() {
  try {
    clearTimeout(stopTimer)
    if (!ctx && !build()) return false
    if (ctx.state === 'suspended') await ctx.resume()
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setTargetAtTime(LEVEL, ctx.currentTime, 0.6)
    return true
  } catch {
    return false
  }
}

export function stopAmbient() {
  if (!ctx || !master) return
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.3)
  clearTimeout(stopTimer)
  stopTimer = setTimeout(() => ctx?.suspend?.().catch(() => {}), 1400) // free the audio thread
}
