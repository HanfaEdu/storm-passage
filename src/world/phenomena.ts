// Natural phenomena at sea (12C2): waterspouts, whirlpools, currents, fog, floating litter, fishing floats, ships
// and pumice rafts. Pure logic: the world, the vessel and the HUD read what comes out. Positions are world
// metres with the game's heading convention (0 is -Z, x to starboard).
import type { DifficultyRules } from '../game/difficulty.ts'
import { randomStream } from '../simulation/math.ts'

export type Kind = 'waterspout' | 'whirlpool' | 'current' | 'fog' | 'debris' | 'fad' | 'ship' | 'pumice'
export type Phase = 'tanda' | 'aktif' | 'reda'

export const kinds: readonly Kind[] = ['waterspout', 'whirlpool', 'current', 'fog', 'debris', 'fad', 'ship', 'pumice']

/** A phenomenon as a mission lists it: placed like a goal, started at a mission second. */
export interface PhenomenonDef {
  kind: Kind
  at: { fwd: number; right: number }
  /** Mission second the warning starts. */
  start: number
  radius?: number
  /** Direction of travel (ship) or flow (current), radians relative to the starting heading. */
  heading?: number
  /** Metres per second: ship speed or current strength. */
  speed?: number
}

export interface Phenomenon {
  kind: Kind
  x: number
  z: number
  radius: number
  vx: number
  vz: number
  phase: Phase
  /** Seconds in the current phase. */
  t: number
  seed: number
  /** Flow strength of a current, m/s. */
  flow: number
}

export interface Wind {
  /** The direction the wind comes from (heading convention). */
  from: number
  speed: number
}

export interface Boat {
  x: number
  z: number
  /** Speed over the water, m/s. */
  speed: number
  heading: number
  /** True under engine power (litter fouls the propeller). */
  engine?: boolean
}

/** What the phenomenon does to the boat while it is inside, per second. */
export interface Effect {
  /** Drift velocity added to the boat, m/s. */
  push: { x: number; z: number }
  /** Turn rate added, rad/s. */
  spin: number
  /** Hull damage per second, already multiplied by the difficulty. */
  damage: number
  /** Fraction of speed lost (0..1). */
  slow: number
  /** How far the boat can see, metres (Infinity when clear). */
  visibility: number
  /** Engine power left (1 = all). */
  engine: number
}

/** Things that happen once to a boat that meets a phenomenon. */
export type Shot =
  | { type: 'fling'; x: number; z: number }
  | { type: 'hit'; damage: number; from: Kind }
  | { type: 'cargo'; amount: number }
  | { type: 'sail'; factor: number; seconds: number }
  | { type: 'jam'; seconds: number }
  | { type: 'tangle'; seconds: number; points: number }
  | { type: 'collect'; points: number }

export const timing: Record<Kind, { tanda: number; aktif: number; reda: number }> = {
  waterspout: { tanda: 10, aktif: 60, reda: 8 },
  whirlpool: { tanda: 8, aktif: 180, reda: 6 },
  current: { tanda: 6, aktif: 600, reda: 6 },
  fog: { tanda: 10, aktif: 150, reda: 12 },
  debris: { tanda: 6, aktif: 600, reda: 4 },
  fad: { tanda: 6, aktif: 600, reda: 4 },
  ship: { tanda: 12, aktif: 90, reda: 6 },
  pumice: { tanda: 8, aktif: 600, reda: 6 },
}

export const defaultRadius: Record<Kind, number> = {
  waterspout: 25,
  whirlpool: 70,
  current: 90,
  fog: 220,
  debris: 22,
  fad: 14,
  ship: 24,
  pumice: 60,
}

export const maxActive = 2
/** Where a waterspout starts to pull, and where it catches the boat. */
export const spoutPullRadius = 60
export const spoutDangerRadius = 25
export const spoutCatchSeconds = 2.5
export const maxFling = 150
export const minFling = 80

const shotDamage = { waterspout: 15, ship: 40 } as const

const wrap = (a: number) => {
  const r = (a + Math.PI) % (2 * Math.PI)
  return (r < 0 ? r + 2 * Math.PI : r) - Math.PI
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** Unit vector of a heading. */
export const dirOf = (heading: number) => ({ x: Math.sin(heading), z: -Math.cos(heading) })

export function spawn(def: PhenomenonDef, origin: { x: number; z: number; heading: number }, wind: Wind, index = 0): Phenomenon {
  const sin = Math.sin(origin.heading)
  const cos = Math.cos(origin.heading)
  const x = origin.x + def.at.fwd * sin + def.at.right * cos
  const z = origin.z - def.at.fwd * cos + def.at.right * sin
  const seed = 1000 + index * 37 + def.kind.length
  const rand = randomStream(seed)
  let vx = 0
  let vz = 0
  let flow = 0
  if (def.kind === 'waterspout') {
    // It drifts with the wind (towards where the wind blows to) at 3-6 m/s.
    const to = wind.from + Math.PI
    const speed = 3 + 3 * rand()
    vx = Math.sin(to) * speed
    vz = -Math.cos(to) * speed
  } else if (def.kind === 'ship') {
    const d = dirOf(origin.heading + (def.heading ?? 0))
    const speed = def.speed ?? 8
    vx = d.x * speed
    vz = d.z * speed
  } else if (def.kind === 'current') {
    const d = dirOf(origin.heading + (def.heading ?? 0))
    flow = def.speed ?? 3
    vx = d.x
    vz = d.z
  }
  return { kind: def.kind, x, z, radius: def.radius ?? defaultRadius[def.kind], vx, vz, phase: 'tanda', t: 0, seed, flow }
}

/** The next state of a phenomenon after `dt` seconds. A finished one stays in `reda` (the field removes it). */
export function step(p: Phenomenon, dt: number): Phenomenon {
  const n = { ...p, t: p.t + dt }
  const T = timing[p.kind]
  if (n.phase === 'tanda' && n.t >= T.tanda) {
    n.phase = 'aktif'
    n.t -= T.tanda
  }
  if (n.phase === 'aktif' && n.t >= T.aktif) {
    n.phase = 'reda'
    n.t -= T.aktif
  }
  // Only these move, and only once they are up.
  if ((p.kind === 'waterspout' || p.kind === 'ship') && n.phase !== 'tanda') {
    n.x += p.vx * dt
    n.z += p.vz * dt
  }
  return n
}

export const done = (p: Phenomenon) => p.phase === 'reda' && p.t >= timing[p.kind].reda

const none = (): Effect => ({ push: { x: 0, z: 0 }, spin: 0, damage: 0, slow: 0, visibility: Infinity, engine: 1 })

/** Pull of a waterspout in m/s at a distance: zero outside 60 m, rising to 5 m/s at the centre. */
export const spoutPull = (d: number) => 5 * clamp01(1 - d / spoutPullRadius) ** 1.2

/** Where a boat is thrown when a waterspout lets go: away from the centre, 80-150 m, a little off line. */
export function flingVector(p: Phenomenon, boat: { x: number; z: number }) {
  const rand = randomStream(p.seed + 7)
  let dx = boat.x - p.x
  let dz = boat.z - p.z
  const d = Math.hypot(dx, dz) || 1
  dx /= d
  dz /= d
  const off = (rand() - 0.5) * 1.6 // up to 46 degrees to either side
  const c = Math.cos(off)
  const s = Math.sin(off)
  const length = Math.min(maxFling, minFling + (maxFling - minFling) * rand())
  return { x: (dx * c - dz * s) * length, z: (dx * s + dz * c) * length }
}

/** The continuous effect on a boat at this moment (the one-time shots are the field's job). */
export function effectOn(p: Phenomenon, boat: Boat, rules: Pick<DifficultyRules, 'hullDamage'>): Effect {
  const e = none()
  const dx = p.x - boat.x
  const dz = p.z - boat.z
  const d = Math.hypot(dx, dz)
  const toward = d > 0 ? { x: dx / d, z: dz / d } : { x: 0, z: 0 }
  // Fog and the visible-from-afar kinds fade in during the warning; the rest only act when up.
  if (p.phase === 'reda' && p.kind !== 'fog') return e
  switch (p.kind) {
    case 'waterspout': {
      if (p.phase !== 'aktif' || d > spoutPullRadius) break
      const pull = spoutPull(d)
      e.push = { x: toward.x * pull, z: toward.z * pull }
      if (d < spoutDangerRadius) e.spin = 2.4
      break
    }
    case 'whirlpool': {
      if (p.phase !== 'aktif' || d > p.radius) break
      const k = 1 - d / p.radius
      // Pulled in, and carried round (anticlockwise seen from above): along the edge it can help.
      const pull = 3 * k
      const swirl = 2.5 * k
      e.push = { x: toward.x * pull + -toward.z * swirl, z: toward.z * pull + toward.x * swirl }
      if (d < p.radius * 0.25) {
        e.spin = 1.5
        e.damage = 4 * rules.hullDamage
      }
      break
    }
    case 'current': {
      if (p.phase !== 'aktif' || d > p.radius) break
      e.push = { x: p.vx * p.flow, z: p.vz * p.flow }
      break
    }
    case 'fog': {
      if (d > p.radius) break
      const ramp = p.phase === 'tanda' ? clamp01(p.t / timing.fog.tanda) : p.phase === 'reda' ? 1 - clamp01(p.t / timing.fog.reda) : 1
      const inner = 60 + 60 * clamp01(d / p.radius)
      e.visibility = lerp(1000, inner, ramp)
      break
    }
    case 'pumice': {
      if (p.phase !== 'aktif' || d > p.radius) break
      e.slow = 0.5
      e.engine = 0.7
      break
    }
    default:
      break
  }
  return e
}

/** A fog's visible effect as 0..1 for the screen veil: 0 at 1000 m of sight or more, 1 at 60 m or less. */
export const fogAmount = (visibility: number) => clamp01((1000 - visibility) / 940)

export interface FieldResult {
  effect: Effect
  shots: Shot[]
  /** Kinds whose warning started this step (for the info card). */
  started: Kind[]
  /** Kinds that have just ended. */
  ended: Kind[]
}

interface Slot {
  def: PhenomenonDef
  index: number
  state: Phenomenon | null
  finished: boolean
  /** Seconds the boat has been inside a waterspout's danger circle. */
  caught: number
  fired: Set<string>
}

/** All the phenomena of a mission: starts them on time, never more than two at once, applies their effects. */
export class PhenomenaField {
  private readonly slots: Slot[]
  private readonly origin: { x: number; z: number; heading: number }
  private readonly wind: Wind

  constructor(defs: readonly PhenomenonDef[], origin: { x: number; z: number; heading: number }, wind: Wind) {
    this.origin = origin
    this.wind = wind
    this.slots = defs.map((def, index) => ({ def, index, state: null, finished: false, caught: 0, fired: new Set<string>() }))
  }

  /** The phenomena that are up right now (warning or active), at most two. */
  get active(): Phenomenon[] {
    return this.slots.filter((s) => s.state && !s.finished).map((s) => s.state!)
  }

  update(dt: number, elapsed: number, boat: Boat, rules: Pick<DifficultyRules, 'hullDamage'>): FieldResult {
    const out: FieldResult = { effect: none(), shots: [], started: [], ended: [] }
    // Start what is due, while there is room.
    for (const s of this.slots) {
      if (s.state || s.finished || elapsed < s.def.start) continue
      if (this.active.length >= maxActive) break
      s.state = spawn(s.def, this.origin, this.wind, s.index)
      out.started.push(s.def.kind)
    }
    for (const s of this.slots) {
      if (!s.state || s.finished) continue
      s.state = step(s.state, dt)
      const p = s.state
      if (done(p)) {
        s.finished = true
        out.ended.push(p.kind)
        continue
      }
      const e = effectOn(p, boat, rules)
      out.effect.push.x += e.push.x
      out.effect.push.z += e.push.z
      out.effect.spin += e.spin
      out.effect.damage += e.damage
      out.effect.slow = Math.max(out.effect.slow, e.slow)
      out.effect.visibility = Math.min(out.effect.visibility, e.visibility)
      out.effect.engine = Math.min(out.effect.engine, e.engine)
      this.shots(s, p, boat, dt, rules, out.shots)
    }
    return out
  }

  private fire(s: Slot, key: string, shot: Shot, into: Shot[]) {
    if (s.fired.has(key)) return
    s.fired.add(key)
    into.push(shot)
  }

  private shots(s: Slot, p: Phenomenon, boat: Boat, dt: number, rules: Pick<DifficultyRules, 'hullDamage'>, into: Shot[]) {
    if (p.phase !== 'aktif') return
    const d = Math.hypot(boat.x - p.x, boat.z - p.z)
    switch (p.kind) {
      case 'waterspout':
        if (d < spoutDangerRadius) {
          s.caught += dt
          if (s.caught >= spoutCatchSeconds && !s.fired.has('catch')) {
            const f = flingVector(p, boat)
            this.fire(s, 'catch', { type: 'fling', x: f.x, z: f.z }, into)
            into.push({ type: 'hit', damage: shotDamage.waterspout * rules.hullDamage, from: 'waterspout' })
            into.push({ type: 'cargo', amount: 30 })
            into.push({ type: 'sail', factor: 0.5, seconds: 8 })
          }
        } else if (!s.fired.has('catch')) s.caught = Math.max(0, s.caught - dt)
        break
      case 'debris':
        if (d < p.radius) {
          if (boat.engine) this.fire(s, 'jam', { type: 'jam', seconds: 5 }, into)
          else if (boat.speed < 4) this.fire(s, 'collect', { type: 'collect', points: 50 }, into)
        }
        break
      case 'fad':
        if (d < p.radius) this.fire(s, 'tangle', { type: 'tangle', seconds: 3, points: -50 }, into)
        break
      case 'ship':
        if (d < p.radius) this.fire(s, 'hit', { type: 'hit', damage: shotDamage.ship * rules.hullDamage, from: 'ship' }, into)
        break
      default:
        break
    }
  }
}

/** How a leg looks to the player: which side to steer to keep clear of a waterspout (perpendicular to its travel). */
export function avoidHeading(p: Phenomenon, boatHeading: number) {
  const travel = Math.atan2(p.vx, -p.vz)
  const a = wrap(travel + Math.PI / 2)
  const b = wrap(travel - Math.PI / 2)
  return Math.abs(wrap(a - boatHeading)) <= Math.abs(wrap(b - boatHeading)) ? a : b
}
