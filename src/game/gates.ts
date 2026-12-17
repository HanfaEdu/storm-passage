// Answer gates (12D1). Pure logic: where the buoy gates go, and whether the boat's path went through one.
// Heading convention: 0 = -Z, clockwise; forward = (sin h, -cos h), right = (cos h, sin h).
import { wrapPi } from '../simulation/wind.ts'

export const gateWidth = 18

export interface Pt {
  x: number
  z: number
}

export interface Gate extends Pt {
  /** Letter on the buoys. */
  label: string
  /** Which choice this gate answers (index into the choices as shown). */
  choice: number
  /** The gate faces the boat's approach: its line is perpendicular to this heading. */
  facing: number
  /** Set once the boat has gone through a wrong gate: it sinks and cannot be chosen again. */
  sunk: boolean
}

export const letters = ['A', 'B', 'C'] as const

const fwd = (h: number) => ({ x: Math.sin(h), z: -Math.cos(h) })
const right = (h: number) => ({ x: Math.cos(h), z: Math.sin(h) })

/** The two ends of a gate's line. */
export function gateEnds(g: Pt & { facing: number }): [Pt, Pt] {
  const r = right(g.facing)
  const h = gateWidth / 2
  return [
    { x: g.x - r.x * h, z: g.z - r.z * h },
    { x: g.x + r.x * h, z: g.z + r.z * h },
  ]
}

const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx

/**
 * True when the straight path from `from` to `to` cuts the gate's line. Either direction counts: a boat
 * that goes through backwards still went through.
 */
export function crossesGate(from: Pt, to: Pt, g: Pt & { facing: number }): boolean {
  const [a, b] = gateEnds(g)
  const dx = to.x - from.x
  const dz = to.z - from.z
  const ex = b.x - a.x
  const ez = b.z - a.z
  const den = cross(dx, dz, ex, ez)
  if (Math.abs(den) < 1e-9) return false // parallel
  const t = cross(a.x - from.x, a.z - from.z, ex, ez) / den
  const u = cross(a.x - from.x, a.z - from.z, dx, dz) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1
}

export interface LayoutInput {
  from: Pt
  heading: number
  count: number
  /** Metres ahead (120–180). */
  distance: number
  /** Metres between gates (about 40). */
  spacing: number
  /** Where the wind comes from, and the dead zone half-angle; both optional. */
  windFrom?: number
  dead?: number
}

/**
 * Turn the heading so that the centre of the gate row is not in the sail's dead zone (the bearing to it must be at
 * least `dead + 12°` off the wind). Turns the least that works; returns the heading unchanged when it already does.
 */
export function openHeading(heading: number, windFrom: number | undefined, dead: number | undefined): number {
  if (windFrom === undefined || dead === undefined) return heading
  const margin = dead + (12 * Math.PI) / 180
  const off = wrapPi(heading - windFrom)
  if (Math.abs(off) >= margin) return heading
  return windFrom + (off >= 0 ? margin : -margin)
}

/** Gates in a row, ahead of the boat. `rightChoice` sets which choice is correct is decided by the caller; here only places. */
export function layoutGates(input: LayoutInput): Gate[] {
  const h = openHeading(input.heading, input.windFrom, input.dead)
  const f = fwd(h)
  const r = right(h)
  const out: Gate[] = []
  for (let i = 0; i < input.count; i++) {
    const side = (i - (input.count - 1) / 2) * input.spacing
    out.push({
      x: input.from.x + f.x * input.distance + r.x * side,
      z: input.from.z + f.z * input.distance + r.z * side,
      label: letters[i] ?? String(i + 1),
      choice: i,
      facing: h,
      sunk: false,
    })
  }
  return out
}

/** A gate-quiz can use gates only for a short question: up to 3 choices and a short text. */
export function fitsGates(q: { tanya: string; pilihan: string[] }): boolean {
  return q.pilihan.length >= 2 && q.pilihan.length <= 3 && q.tanya.length <= 140
}

export type GateEvent = { type: 'right'; choice: number } | { type: 'wrong'; choice: number }

/**
 * One board of gates for one question. `step` is called with the boat's last and current position; it returns what
 * happened (at most one gate per step: the first one cut along the path wins).
 */
export class GateBoard {
  readonly gates: Gate[]
  readonly correct: number
  done = false
  wrongCount = 0

  constructor(gates: Gate[], correct: number) {
    this.gates = gates
    this.correct = correct
  }

  step(from: Pt, to: Pt): GateEvent | null {
    if (this.done) return null
    let best: { g: Gate; d: number } | null = null
    for (const g of this.gates) {
      if (g.sunk || !crossesGate(from, to, g)) continue
      const d = Math.hypot(g.x - from.x, g.z - from.z)
      if (!best || d < best.d) best = { g, d }
    }
    if (!best) return null
    if (best.g.choice === this.correct) {
      this.done = true
      return { type: 'right', choice: best.g.choice }
    }
    best.g.sunk = true
    this.wrongCount++
    return { type: 'wrong', choice: best.g.choice }
  }

  /** How many gates are still standing. */
  get open() {
    return this.gates.filter((g) => !g.sunk).length
  }
}
