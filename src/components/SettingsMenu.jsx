import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useUiStore } from '../store/uiStore'
import { useCameraStore } from '../store/cameraStore'
import { usePlayerStore } from '../store/playerStore'
import { systemPrefersReducedMotion } from '../lib/motion'
import { SHORTCUTS } from './A11y'
import useInstallPrompt from '../hooks/useInstallPrompt'
import useViewport from '../hooks/useViewport'
import { CONTROL_STEPS } from './OnboardingHint'
import { toast } from '../store/toastStore'

export function Switch({ checked, onChange, label, disabled, id }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className="tap shrink-0 disabled:opacity-40">
      <span className={`relative block h-7 w-12 rounded-full transition-colors ${checked ? 'bg-brand-dark' : 'bg-ink/30'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

const QUALITY = ['Low', 'Medium', 'High']
const VIEWS = [['top', 'Top'], ['third', '3rd'], ['first', '1st']]

function Row({ title, hint, children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{title}</p>
        {hint && <p className="text-xs leading-snug text-ink/70">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/* Display and sound settings: Lite mode, ambient sound, reduce motion, replay tips, shortcuts.
   variant "3d" (floating, top right) | "classic" (inline in the header). */
export default function SettingsMenu({ variant = '3d', can3d = true }) {
  const [open, setOpen] = useState(false)
  const [keys, setKeys] = useState(false)
  const [help, setHelp] = useState(false)
  const { isCoarse } = useViewport()
  const lite = useUiStore((s) => s.lite)
  const setLite = useUiStore((s) => s.setLite)
  const motionPref = useUiStore((s) => s.motion)
  const setMotion = useUiStore((s) => s.setMotion)
  const sound = useUiStore((s) => s.sound)
  const setSound = useUiStore((s) => s.setSound)
  const quality = useUiStore((s) => s.quality)
  const qualityMode = useUiStore((s) => s.qualityMode)
  const setQualityMode = useUiStore((s) => s.setQualityMode)
  const headBob = useUiStore((s) => s.headBob)
  const setHeadBob = useUiStore((s) => s.setHeadBob)
  const footsteps = useUiStore((s) => s.footsteps)
  const setFootsteps = useUiStore((s) => s.setFootsteps)
  const onboarded = useUiStore((s) => s.onboarded)
  const setOnboarded = useUiStore((s) => s.setOnboarded)
  const showCustomers = useUiStore((s) => s.showCustomers)
  const setShowCustomers = useUiStore((s) => s.setShowCustomers)
  const mouseLean = useUiStore((s) => s.mouseLean)
  const setMouseLean = useUiStore((s) => s.setMouseLean)
  const lookMode = useUiStore((s) => s.lookMode)
  const setLookMode = useUiStore((s) => s.setLookMode)
  const lookSens = useUiStore((s) => s.lookSens)
  const setLookSens = useUiStore((s) => s.setLookSens)
  const invertLook = useUiStore((s) => s.invertLook)
  const setInvertLook = useUiStore((s) => s.setInvertLook)
  const joySize = useUiStore((s) => s.joySize)
  const setJoySize = useUiStore((s) => s.setJoySize)
  const joyOpacity = useUiStore((s) => s.joyOpacity)
  const setJoyOpacity = useUiStore((s) => s.setJoyOpacity)
  const handed = useUiStore((s) => s.handed)
  const setHanded = useUiStore((s) => s.setHanded)
  const joyMode = useUiStore((s) => s.joyMode)
  const setJoyMode = useUiStore((s) => s.setJoyMode)
  const touchSens = useUiStore((s) => s.touchSens)
  const setTouchSens = useUiStore((s) => s.setTouchSens)
  const invertY = useUiStore((s) => s.invertY)
  const setInvertY = useUiStore((s) => s.setInvertY)
  const runButton = useUiStore((s) => s.runButton)
  const setRunButton = useUiStore((s) => s.setRunButton)
  const gyro = useUiStore((s) => s.gyro)
  const setGyro = useUiStore((s) => s.setGyro)
  const setEditControls = useUiStore((s) => s.setEditControls)
  const steerZones = useUiStore((s) => s.steerZones)
  const setSteerZones = useUiStore((s) => s.setSteerZones)
  const viewMode = usePlayerStore((s) => s.viewMode)
  const setViewMode = usePlayerStore((s) => s.setViewMode)
  const setUiOpen = useCameraStore((s) => s.setUiOpen)
  const { available: canInstall, install } = useInstallPrompt()
  const btn = useRef(null)
  const box = useRef(null)
  const wasOpen = useRef(false)
  const panelId = useId()
  const is3d = variant === '3d'

  // Gyro: the iOS permission prompt must start from this tap, so requestPermission is the first call (before any await)
  const toggleGyro = async (v) => {
    if (!v) return setGyro(false)
    try {
      const D = window.DeviceMotionEvent
      if (D && typeof D.requestPermission === 'function') {
        const r = await D.requestPermission()
        if (r !== 'granted') return toast.error('Motion access was not allowed')
      }
      setGyro(true)
    } catch {
      toast.error('Gyro look is not available on this device')
    }
  }
  const Seg = ({ value, items, onPick, label }) => (
    <div role="group" aria-label={label} className="flex shrink-0 gap-0.5 rounded-pill bg-ink/10 p-0.5">
      {items.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)} className={`min-h-[44px] min-w-[44px] rounded-pill px-2 text-xs font-bold ${value === id ? 'bg-ink text-white' : 'text-ink/70'}`}>
          {text}
        </button>
      ))}
    </div>
  )

  // A panel owns Esc while open (BackButton checks uiOpen)
  useEffect(() => {
    setUiOpen(open)
    if (wasOpen.current && !open) btn.current?.focus()
    wasOpen.current = open
    return () => open && setUiOpen(false)
  }, [open, setUiOpen])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  // "?" shortcut opens the menu with the shortcut list
  useEffect(() => {
    if (!is3d) return
    const h = () => { setOpen(true); setKeys(true) }
    window.addEventListener('technest:shortcuts', h)
    return () => window.removeEventListener('technest:shortcuts', h)
  }, [is3d])

  const sysReduced = systemPrefersReducedMotion()

  return (
    <div
      ref={box}
      className={is3d ? 'fixed z-40' : 'relative'}
      style={is3d ? { top: 'max(env(safe-area-inset-top), 0.5rem)', right: 'max(env(safe-area-inset-right), 0.75rem)' } : undefined}
    >
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Display and sound settings"
        aria-expanded={open}
        aria-controls={panelId}
        className="glass-pill tap h-11 w-11 text-ink"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="dialog"
            aria-label="Display and sound settings"
            className="absolute right-0 top-full mt-2 max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-3xl bg-white/95 p-4 shadow-glass backdrop-blur-xl"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <h2 className="mb-1 font-display text-xl font-extrabold">Settings</h2>
            <div className="divide-y divide-ink/10">
              <Row title={is3d ? 'Lite mode' : '3D store'} hint={is3d ? 'Simple 2D shop. Faster on older phones.' : can3d ? 'Walk through the virtual store.' : '3D is not supported on this device.'}>
                <Switch
                  checked={is3d ? lite : !lite && can3d}
                  disabled={!is3d && !can3d}
                  onChange={(v) => setLite(is3d ? v : !v)}
                  label={is3d ? 'Lite mode' : '3D store'}
                />
              </Row>
              {is3d && (
                <Row title="Ambient sound" hint="Soft store atmosphere. Off by default.">
                  <Switch checked={sound} onChange={setSound} label="Ambient sound" />
                </Row>
              )}
              <Row title="Reduce motion" hint={sysReduced ? 'Your device already asks for less motion.' : 'Fewer animations and no camera drift.'}>
                <Switch checked={sysReduced || motionPref === 'reduce'} disabled={sysReduced} onChange={(v) => setMotion(v ? 'reduce' : 'system')} label="Reduce motion" />
              </Row>
              {is3d && (
                <Row title="Show staff" hint="Staff in each section greet you. Off on phones.">
                  <Switch checked={showCustomers} onChange={setShowCustomers} label="Show staff" />
                </Row>
              )}
              {is3d && !isCoarse && (
                <Row title="Mouse look" hint="Lock: move the mouse to look, Esc frees the cursor. Drag: hold the left button. Steer: move the mouse toward the left or right edge to turn. Z / X or [ ] also turn.">
                  <select value={lookMode} onChange={(e) => setLookMode(e.target.value)} aria-label="Mouse look mode" className="tap shrink-0 rounded-pill bg-white px-3 text-sm font-semibold text-ink">
                    <option value="lock">Lock</option>
                    <option value="steer">Steer</option>
                    <option value="drag">Drag</option>
                  </select>
                </Row>
              )}
              {is3d && !isCoarse && lookMode === 'lock' && (
                <Row title="Mouse sensitivity" hint={`${lookSens.toFixed(1)}x`}>
                  <input type="range" min="0.3" max="3" step="0.1" value={lookSens} onChange={(e) => setLookSens(Number(e.target.value))} aria-label="Mouse sensitivity" className="w-28 shrink-0" />
                </Row>
              )}
              {is3d && (
                <Row title="Invert look" hint="Off: drag right to look right. On: reversed (first person too).">
                  <Switch checked={invertLook} onChange={setInvertLook} label="Invert look" />
                </Row>
              )}
              {is3d && !isCoarse && lookMode === 'steer' && (
                <Row title="Look without clicking" hint="In zones and product views the view follows the mouse. Off: drag to look.">
                  <Switch checked={steerZones} onChange={setSteerZones} label="Look without clicking" />
                </Row>
              )}
              {is3d && isCoarse && (
                <>
                  <Row title="Joystick size" hint="Small 80, Medium 112, Large 160 px. Smaller in landscape.">
                    <Seg value={joySize} label="Joystick size" onPick={setJoySize} items={[['S', 'S'], ['M', 'M'], ['L', 'L']]} />
                  </Row>
                  <Row title="Control opacity" hint="Fades to 35% when idle.">
                    <input type="range" min="0.3" max="1" step="0.05" value={joyOpacity} onChange={(e) => setJoyOpacity(e.target.value)} aria-label="Control opacity" className="w-28 shrink-0 accent-ink" />
                  </Row>
                  <Row title="Hand" hint="Right-handed: stick on the left. Left-handed: stick on the right.">
                    <Seg value={handed} label="Hand" onPick={setHanded} items={[['right', 'Right'], ['left', 'Left']]} />
                  </Row>
                  <Row title="Joystick" hint="Floating appears under your thumb. Fixed stays in one place.">
                    <Seg value={joyMode} label="Joystick type" onPick={setJoyMode} items={[['floating', 'Float'], ['fixed', 'Fixed']]} />
                  </Row>
                  <Row title="Look sensitivity" hint="Touch drag on the look side.">
                    <input type="range" min="0.3" max="3" step="0.1" value={touchSens} onChange={(e) => setTouchSens(e.target.value)} aria-label="Look sensitivity" className="w-28 shrink-0 accent-ink" />
                  </Row>
                  <Row title="Invert Y" hint="Reverses up and down for touch look.">
                    <Switch checked={invertY} onChange={setInvertY} label="Invert Y" />
                  </Row>
                  <Row title="Run button" hint="Hold to run. Off by default.">
                    <Switch checked={runButton} onChange={setRunButton} label="Run button" />
                  </Row>
                  {typeof window !== 'undefined' && 'DeviceMotionEvent' in window && (
                    <Row title="Gyro look" hint="Tilt and turn the phone for a small extra look. Off by default.">
                      <Switch checked={gyro} onChange={toggleGyro} label="Gyro look" />
                    </Row>
                  )}
                  <Row title="Edit controls" hint="Drag the fixed stick and run button where you like.">
                    <button type="button" onClick={() => { setOpen(false); setEditControls(true) }} className="tap shrink-0 rounded-pill bg-ink px-4 text-sm font-semibold text-white">Edit</button>
                  </Row>
                </>
              )}
              {is3d && (
                <Row title="Mouse look lean" hint="Desktop only. The view leans a little toward the mouse. Off by default.">
                  <Switch checked={mouseLean} onChange={setMouseLean} label="Mouse look lean" />
                </Row>
              )}
              {is3d && (
                <Row title="Footstep sound" hint="Soft steps while you walk. Off by default.">
                  <Switch checked={footsteps} onChange={setFootsteps} label="Footstep sound" />
                </Row>
              )}
              {is3d && (
                <Row title="Head bob" hint={sysReduced || motionPref === 'reduce' ? 'Disabled while Reduce motion is on.' : 'First-person view only. Off by default.'}>
                  <Switch checked={headBob && !(sysReduced || motionPref === 'reduce')} disabled={sysReduced || motionPref === 'reduce'} onChange={setHeadBob} label="Head bob" />
                </Row>
              )}
              {is3d && (
                <Row title="Controls help" hint="Show the how-to-move card.">
                  <Switch checked={!onboarded} onChange={(v) => setOnboarded(!v)} label="Controls help" />
                </Row>
              )}
              {is3d && (
                <Row title="View mode" hint="Also key V.">
                  <div role="group" aria-label="View mode" className="flex shrink-0 gap-0.5 rounded-pill bg-ink/10 p-0.5">
                    {VIEWS.map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={viewMode === id}
                        onClick={() => setViewMode(id)}
                        className={`min-h-[44px] min-w-[44px] rounded-pill px-2 text-xs font-bold ${viewMode === id ? 'bg-ink text-white' : 'text-ink/70'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </Row>
              )}
              {is3d && (
                <div className="py-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-ink">Quality</p>
                    <span className="rounded-pill bg-ink/10 px-3 py-1 text-xs font-bold" role="status">Active: {QUALITY[quality]}{qualityMode === 'auto' ? ' (auto)' : ''}</span>
                  </div>
                  <p className="text-xs leading-snug text-ink/70">Auto keeps the store smooth by itself. Pick a level to fix it. Phones stay at Medium or lower.</p>
                  <div className="mt-1">
                    <Seg value={String(qualityMode)} label="Quality" onPick={(id) => setQualityMode(id === 'auto' ? 'auto' : Number(id))} items={[['auto', 'Auto'], ['0', 'Low'], ['1', 'Med'], ['2', 'High']]} />
                  </div>
                </div>
              )}
            </div>

            {canInstall && (
              <button type="button" className="mt-3 min-h-tap w-full rounded-pill bg-ink px-4 text-sm font-semibold text-white" onClick={async () => { await install(); setOpen(false) }}>
                Install Sun Infotech app
              </button>
            )}

            {is3d && (
              <div className="mt-3 flex flex-col gap-1">
                <button type="button" className="min-h-tap rounded-xl px-2 text-left text-sm font-semibold text-brand-dark active:bg-ink/5" onClick={() => { setOnboarded(false); setOpen(false) }}>
                  Show tips again
                </button>
                <button type="button" className="min-h-tap rounded-xl px-2 text-left text-sm font-semibold text-ink/80 active:bg-ink/5" aria-expanded={help} onClick={() => setHelp((k) => !k)}>
                  Controls {help ? '▴' : '▾'}
                </button>
                {help && (
                  <ol className="rounded-xl bg-offwhite p-3 text-xs">
                    {(isCoarse ? CONTROL_STEPS.touch : CONTROL_STEPS.desktop).map((c, i) => (
                      <li key={c.title} className="flex gap-3 py-1">
                        <span className="w-4 shrink-0 font-bold text-ink">{i + 1}</span>
                        <span className="text-ink/80"><b className="text-ink">{c.title}.</b> {c.text}</span>
                      </li>
                    ))}
                  </ol>
                )}
                <button type="button" className="min-h-tap rounded-xl px-2 text-left text-sm font-semibold text-ink/80 active:bg-ink/5" aria-expanded={keys} onClick={() => setKeys((k) => !k)}>
                  Keyboard shortcuts {keys ? '▴' : '▾'}
                </button>
                {keys && (
                  <dl className="rounded-xl bg-offwhite p-3 text-xs">
                    {SHORTCUTS.map(([k, d]) => (
                      <div key={k} className="flex gap-3 py-1">
                        <dt className="w-12 shrink-0 font-bold text-ink">{k}</dt>
                        <dd className="text-ink/80">{d}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
