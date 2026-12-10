import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { easing } from 'maath'
import Human from './Human'
import { resolve } from './collision'
import { usePlayerStore } from '../../store/playerStore'
import { useCameraStore } from '../../store/cameraStore'
import { useUiStore } from '../../store/uiStore'
import useViewport from '../../hooks/useViewport'

/* One staff member per section (4 max); each greets the customer with a welcome quote when they come close. World-space homes, all outside the furniture colliders.
   hx / hz  : home position       rot : facing the furniture (Human faces +z at rot 0)
   slide    : unit axis along the furniture (avoid + shelf steps move along it)
   cycle    : [[pose, seconds], ...] looped; walk (step along the shelf) = [pose, seconds, step metres] */
const NPCS = [
  {
    id: 'laptops', role: 'Laptops team',
    quotes: ['Welcome to Laptops & Desktops! Looking for work, study or gaming?', 'Hi there! I can help you compare laptops.', 'Need a recommendation? Just ask me.'],
    hx: -2.3, hz: -5.5, rot: Math.PI, slide: [1, 0], t0: 0,
    look: { skin: '#F1CDB0', hair: '#7A4B27', shirt: '#7C5CFF', pants: '#2B2F3A', shoes: '#F2F2F2' },
    cycle: [['browse', 7], ['look', 2.5]],
  },
  {
    id: 'mobiles', role: 'Mobiles team',
    quotes: ['Welcome to Mobiles! Looking for a new phone?', 'Hello! Want help comparing two phones?', 'Ask me about camera, battery or budget.'],
    hx: -5.8, hz: -3.3, rot: -Math.PI / 2, slide: [0, 1], t0: 2,
    look: { skin: '#C68A62', hair: '#111111', shirt: '#E8527A', pants: '#35405A', shoes: '#FFFFFF' },
    cycle: [['browse', 5], ['step', 1, 0.45], ['browse', 4], ['step', 1, -0.45]],
  },
  {
    id: 'accessories', role: 'Accessories team',
    quotes: ['Welcome to Accessories! Chargers, cases, headphones and more.', 'Hi! Looking for something for your phone or laptop?', 'Take your time, I am happy to help.'],
    hx: 5.8, hz: -1.1, rot: Math.PI / 2, slide: [0, 1], t0: 4,
    look: { skin: '#8D5A3B', hair: '#1C1410', shirt: '#F0A02B', pants: '#3A4A3F', shoes: '#1F1F1F' },
    cycle: [['look', 8], ['browse', 3]],
  },
  {
    id: 'services', role: 'Service desk',
    quotes: ['Welcome to Repair & Services! How can I help today?', 'Phone or laptop not working? Tell us about it.', 'Book a repair here, we will message you on WhatsApp.'],
    hx: 1.3, hz: 4.95, rot: 0, slide: [1, 0], t0: 1,
    look: { skin: '#E8B894', hair: '#C9A24A', shirt: '#2FA8A0', pants: '#4A3F36', shoes: '#F5F5F5' },
    cycle: [['talk', 12]],
  },
]

const AVOID = 1.6 // customer closer than this: the NPC makes room along the furniture
const MAX_SLIDE = 1.3
const STEP_SPEED = 0.5
const noRay = () => null
const GREET_R = 3.0 // customer closer than this: the staff member greets
const GREET_S = 5 // seconds a quote stays
const GREET_GAP = 25 // seconds before the next greeting

function Npc({ cfg }) {
  const root = useRef()
  const [pose, setPose] = useState('idle')
  const [quote, setQuote] = useState(null) // changes only when a greeting starts / ends
  const tag = useRef()
  // all mutable state lives in one object: nothing is allocated inside useFrame
  const s = useRef({
    t: cfg.t0, i: 0, left: cfg.cycle[0][1], step: 0, stepTo: 0, step0: 0,
    avoid: 0, x: cfg.hx, z: cfg.hz, rot: cfg.rot, pose: 'idle', walking: false, init: false,
    clock: 0, greetFrom: 0, greetUntil: 0, nextGreet: 0, q: 0, greeting: false,
    mo: { speed: 0, acc: 0, turn: 0 }, // real speed for the walk cycle (shared with Human, no re-render)
  })

  // never intercept pointer events or product clicks
  useEffect(() => {
    const g = root.current
    g?.traverse((o) => { o.raycast = noRay })
  }, [])

  useFrame((_, delta) => {
    const g = root.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    const a = s.current
    const { motion: m, intro } = usePlayerStore.getState()
    const cs = useCameraStore.getState()

    // greeting: when the customer comes close (or enters this section) the staff member turns to them and says hello
    a.clock += dt
    const pd = Math.hypot(m.x - a.x, m.z - a.z)
    if (intro === 'done' && !a.greeting && a.clock >= a.nextGreet && (pd < GREET_R || cs.mode === cfg.id)) {
      a.greeting = true
      a.greetFrom = a.clock
      a.greetUntil = a.clock + GREET_S
      a.nextGreet = a.greetUntil + GREET_GAP
      setQuote(cfg.quotes[a.q++ % cfg.quotes.length])
    } else if (a.greeting && (a.clock >= a.greetUntil || (pd > GREET_R + 2.5 && cs.mode === 'store'))) {
      a.greeting = false
      setQuote(null)
    }
    if (!a.greeting && pd > 6) a.nextGreet = Math.min(a.nextGreet, a.clock + 2) // welcomes again after the customer comes back

    // behaviour timeline
    a.left -= dt
    const cur = cfg.cycle[a.i]
    if (a.left <= 0) {
      a.i = (a.i + 1) % cfg.cycle.length
      a.left = cfg.cycle[a.i][1]
      if (cfg.cycle[a.i][0] === 'step') { a.step0 = a.step; a.stepTo = a.step + cfg.cycle[a.i][2] }
    }
    const d = a.stepTo - a.step
    if (Math.abs(d) > 0.001) a.step += Math.sign(d) * Math.min(Math.abs(d), STEP_SPEED * dt)

    // keep clear of the customer: slide sideways along the furniture, never into it
    const sx = cfg.slide[0]
    const sz = cfg.slide[1]
    const bx = cfg.hx + sx * a.step
    const bz = cfg.hz + sz * a.step
    const dist = Math.hypot(bx - m.x, bz - m.z)
    const side = (bx - m.x) * sx + (bz - m.z) * sz >= 0 ? 1 : -1
    const want = dist < AVOID ? side * ((AVOID - dist) / AVOID) * MAX_SLIDE : 0
    easing.damp(a, 'avoid', want, 0.35, dt)

    const px = a.x
    const pz = a.z
    a.x = bx + sx * a.avoid
    a.z = bz + sz * a.avoid
    resolve(a, 0.25) // never inside zone furniture
    const vx = (a.x - px) / Math.max(dt, 1e-4)
    const vz = (a.z - pz) / Math.max(dt, 1e-4)
    const sp = Math.hypot(vx, vz)
    a.mo.speed += (sp - a.mo.speed) * (1 - Math.exp(-dt / 0.12))
    g.position.set(a.x, 0, a.z)

    const moving = a.init && a.mo.speed > (a.walking ? 0.12 : 0.18) // hysteresis
    a.walking = moving
    a.init = true
    const target = moving ? Math.atan2(vx, vz) : a.greeting ? Math.atan2(m.x - a.x, m.z - a.z) : cfg.rot
    easing.dampAngle(a, 'rot', target, 0.18, dt)
    g.rotation.y = a.rot

    const base = cur[0] === 'step' ? 'browse' : cur[0]
    const greetPose = cfg.id === 'services' && a.clock - a.greetFrom < 2.4 ? 'wave' : 'talk' // service desk waves hello first
    const next = moving ? 'idle' : a.greeting ? greetPose : base // walking is driven by the real speed, not by a pose
    if (tag.current) tag.current.position.set(a.x, 0, a.z)
    if (next !== a.pose) { a.pose = next; setPose(next) }
  })

  return (
    <>
      <Human ref={root} {...cfg.look} pose={pose} motion={s.current.mo} position={[cfg.hx, 0, cfg.hz]} rotation={[0, cfg.rot, 0]} />
      <group ref={tag} position={[cfg.hx, 0, cfg.hz]}>
        {quote && (
          <Html position={[0, 2.05, 0]} center pointerEvents="none" zIndexRange={[10, 0]}>
            <div role="status" className="glass-pill pointer-events-none w-max max-w-[220px] px-3 py-1.5 text-center">
              <p className="text-xs font-bold tracking-wide text-wood-dark">{cfg.role}</p>
              <p className="text-xs font-semibold leading-snug text-ink">{quote}</p>
            </div>
          </Html>
        )}
      </group>
    </>
  )
}

// Shown on desktop only (off on phones / touch). An auto quality drop never removes them.
export default function Npcs() {
  const { lowPower } = useViewport()
  const show = useUiStore((s) => s.showCustomers)
  if (!show || lowPower) return null
  return NPCS.map((cfg) => <Npc key={cfg.id} cfg={cfg} />)
}
