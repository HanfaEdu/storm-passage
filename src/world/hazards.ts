// Hazards on the sea: reefs, rocks and shoals, and the repair kits that float among them.
// Pure logic (no DOM, no Three), so the rules can be tested on their own.
import { randomStream } from '../simulation/math.ts'

export type HazardKind = 'reef' | 'rock' | 'shoal'

/** Mission data: a hazard `fwd` metres ahead of the start and `right` to starboard. */
export interface HazardDef {
  kind: HazardKind
  at: { fwd: number; right: number }
  radius: number
}

/** A random scatter that never blocks a required leg (see `legClear`). */
export interface HazardField {
  seed: number
  count: number
  /** Metres from the start: `fwd` (ahead) and `right` (starboard) ranges. */
  area: { fwd: [number, number]; right: [number, number] }
  kinds?: HazardKind[]
}

export interface Hazard {
  kind: HazardKind
  x: number
  z: number
  radius: number
}

export interface Pose {
  x: number
  z: number
  heading: number
}

export interface Origin {
  x: number
  z: number
  heading: number
}

/** Metres either side of a required leg that stay free of hazards, in total. */
export const corridorWidth = 30
export const reefDamagePerSecond = 4
export const reefSpeedCap = 3
export const shoalSlowdown = 0.6
export const rockGrace = 1.5
export const repairKitAmount = 25
export const repairKitRadius = 12
/** Half the length of the hull: where the bow and stern points sit. */
const halfLength = 5.55

const forward = (heading: number) => ({ x: Math.sin(heading), z: -Math.cos(heading) })

/** The point `fwd` ahead and `right` to starboard of a start, whatever its heading. */
export function relative(origin: Origin, fwd: number, right: number) {
  const f = forward(origin.heading)
  const r = { x: Math.cos(origin.heading), z: Math.sin(origin.heading) }
  return { x: origin.x + f.x * fwd + r.x * right, z: origin.z + f.z * fwd + r.z * right }
}

export function placeHazards(defs: readonly HazardDef[], origin: Origin): Hazard[] {
  return defs.map((d) => ({ kind: d.kind, radius: d.radius, ...relative(origin, d.at.fwd, d.at.right) }))
}

/** The hazards a mission has, fixed ones and the scatter, in world coordinates. */
export function hazardsOf(
  def: {
    hazards?: readonly HazardDef[]
    hazardField?: HazardField
    repairKits?: readonly { fwd: number; right: number }[]
    objectives: readonly unknown[]
  },
  origin: Origin,
  /** The level's `hazardDensity`: it scales how many scattered hazards there are (fixed ones stay). */
  density = 1,
): Hazard[] {
  const fixed = placeHazards(def.hazards ?? [], origin)
  if (!def.hazardField) return fixed
  const legs = legsFor(origin, def as { objectives: any[] })
  // Repair kits are kept clear too: a kit is a reward, not a trap.
  const kits: Hazard[] = (def.repairKits ?? []).map((k) => ({ kind: 'shoal', radius: 14, ...relative(origin, k.fwd, k.right) }))
  // The scatter is drawn in order from the seed, so a lower density keeps the first hazards of a higher one.
  const field = density === 1 ? def.hazardField : { ...def.hazardField, count: Math.max(0, Math.round(def.hazardField.count * density)) }
  return [...fixed, ...scatter(field, origin, legs, [...fixed, ...kits])]
}

/** The kits of a mission in world coordinates. */
export function kitsOf(def: { repairKits?: readonly { fwd: number; right: number }[] }, origin: Origin): Kit[] {
  return (def.repairKits ?? []).map((k) => ({ ...relative(origin, k.fwd, k.right), taken: false }))
}

/** The straight legs between the start and each goal that has a place on the sea. */
export function legsFor(origin: Origin, def: { objectives: any[] }): [{ x: number; z: number }, { x: number; z: number }][] {
  const legs: [{ x: number; z: number }, { x: number; z: number }][] = []
  let last = { x: origin.x, z: origin.z }
  for (const o of def.objectives) {
    let p: { x: number; z: number } | null = null
    if (o.at && 'fwd' in o.at) p = relative(origin, o.at.fwd, o.at.right)
    else if (o.at && 'north' in o.at) p = { x: origin.x + o.at.east, z: origin.z - o.at.north }
    if (!p) continue
    legs.push([last, p])
    last = p
  }
  return legs
}

const points = (p: Pose) => {
  const f = forward(p.heading)
  return [
    { x: p.x + f.x * halfLength, z: p.z + f.z * halfLength },
    { x: p.x, z: p.z },
    { x: p.x - f.x * halfLength, z: p.z - f.z * halfLength },
  ]
}

/** True when the bow, the middle or the stern is inside the hazard's circle. */
export function inside(h: Hazard, p: Pose) {
  return points(p).some((q) => Math.hypot(q.x - h.x, q.z - h.z) <= h.radius)
}

/** Hull damage of a rock hit: 12 × speed / 10 (m/s). */
export const rockDamage = (speed: number) => (12 * Math.abs(speed)) / 10

export interface Contact {
  /** Hull damage this step, after the difficulty. */
  damage: number
  /** The boat comes to a halt (a rock). */
  stop: boolean
  /** Where to move the boat to leave the rock (metres, a vector). */
  push: { x: number; z: number } | null
  /** Top speed while over a reef, m/s; null when free. */
  speedCap: number | null
  /** Fraction of speed lost to a shoal (0 when free). */
  slow: number
  hazard: Hazard | null
}

/** Distance of the point from a segment. */
function segmentDistance(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len2 = dx * dx + dz * dz
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz))
}

/** True when no hazard comes within half the corridor width of the straight leg `a` to `b`. */
export function legClear(
  a: { x: number; z: number },
  b: { x: number; z: number },
  hazards: readonly Hazard[],
  width = corridorWidth,
) {
  return hazards.every((h) => segmentDistance(h, a, b) - h.radius >= width / 2)
}

const radiusOf: Record<HazardKind, [number, number]> = {
  reef: [8, 25],
  rock: [3, 6],
  shoal: [10, 25],
}

/**
 * A random field from a seed. Hazards are not placed within the corridor of any leg, nor on top of one another,
 * so a boat that steers straight always has a way through.
 */
export function scatter(
  field: HazardField,
  origin: Origin,
  legs: readonly [{ x: number; z: number }, { x: number; z: number }][],
  existing: readonly Hazard[] = [],
): Hazard[] {
  const rand = randomStream(field.seed)
  const kinds = field.kinds ?? ['reef', 'reef', 'rock', 'shoal']
  const out: Hazard[] = []
  const [f0, f1] = field.area.fwd
  const [r0, r1] = field.area.right
  for (let tries = 0; out.length < field.count && tries < field.count * 60; tries++) {
    const kind = kinds[Math.floor(rand() * kinds.length)]
    const [lo, hi] = radiusOf[kind]
    const radius = Math.round((lo + (hi - lo) * rand()) * 10) / 10
    const at = relative(origin, f0 + (f1 - f0) * rand(), r0 + (r1 - r0) * rand())
    const h: Hazard = { kind, radius, ...at }
    if (!legs.every(([a, b]) => legClear(a, b, [h]))) continue
    // A goal itself is never beside a hazard either.
    if (legs.some(([, b]) => Math.hypot(b.x - h.x, b.z - h.z) - h.radius < corridorWidth / 2 + 10)) continue
    if ([...existing, ...out].some((o) => Math.hypot(o.x - h.x, o.z - h.z) < o.radius + h.radius + 4)) continue
    out.push(h)
  }
  return out
}

/** Checks the boat against the hazards every step and remembers the grace after a rock hit. */
export class HazardTracker {
  private grace = 0
  readonly hazards: readonly Hazard[]

  constructor(hazards: readonly Hazard[]) {
    this.hazards = hazards
  }

  step(dt: number, pose: Pose, speed: number, rules: { hullDamage: number }): Contact {
    this.grace = Math.max(0, this.grace - dt)
    const result: Contact = { damage: 0, stop: false, push: null, speedCap: null, slow: 0, hazard: null }
    let rock: Hazard | null = null
    for (const h of this.hazards) {
      if (!inside(h, pose)) continue
      if (h.kind === 'rock') rock ??= h
      else if (h.kind === 'reef') {
        result.damage += reefDamagePerSecond * dt * rules.hullDamage
        result.speedCap = reefSpeedCap
        result.hazard ??= h
      } else {
        result.slow = shoalSlowdown
        result.hazard ??= h
      }
    }
    if (rock) {
      result.stop = true
      result.hazard = rock
      // Leave along the line from the rock to the boat, until the bow point is clear of the circle.
      let dx = pose.x - rock.x
      let dz = pose.z - rock.z
      const d = Math.hypot(dx, dz) || 1
      dx /= d
      dz /= d
      const reach = rock.radius + halfLength + 1 - d
      result.push = { x: dx * Math.max(0, reach), z: dz * Math.max(0, reach) }
      if (this.grace === 0) {
        result.damage += rockDamage(speed) * rules.hullDamage
        this.grace = rockGrace
      }
    }
    return result
  }
}

export interface Kit {
  x: number
  z: number
  taken: boolean
}

/** Hull points given by the kits the boat is on top of; each kit works once. */
export function pickKits(kits: Kit[], pose: { x: number; z: number }) {
  let gained = 0
  for (const k of kits) {
    if (k.taken || Math.hypot(k.x - pose.x, k.z - pose.z) > repairKitRadius) continue
    k.taken = true
    gained += repairKitAmount
  }
  return gained
}
