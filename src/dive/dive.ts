// The dive state machine. Pure logic: no DOM, no three.js, fully testable.
//
//   surface --dive--> closing --(done)--> under --surface--> rising --(at top)--> opening --(done)--> surface
//
// `closing` and `opening` are the ±2.5 s transformation of the boat at the surface (sails furl,
// masts fold, dome closes). `under` and `rising` are spent in the underwater scene.
import { notchTable } from '../simulation/throttle.ts'

export type DivePhase = 'surface' | 'closing' | 'under' | 'rising' | 'opening'

/** Seconds for the boat to close up or open out. */
export const transformSeconds = 2.5
/** The boat must be slower than this (m/s) to dive. */
export const maxDiveSpeed = 3
/** Metres below the surface at which a rising boat counts as having surfaced. */
export const surfaceDepth = 2.4

export type DiveBlock = 'speed' | 'mission' | 'busy'

export interface DiveContext {
  /** Boat speed at the surface (m/s). */
  speed: number
  /** True in free roam and in missions that ask for a dive. */
  allowed: boolean
}

export class DiveController {
  phase: DivePhase = 'surface'
  /** Transformation 0 (sailing) … 1 (closed). Drives `boat.setDive`. */
  amount = 0
  /** `prefers-reduced-motion`: the change is instant. */
  reduced = false

  /** True while the underwater scene is what the player sees. */
  get submerged() {
    return this.phase === 'under' || this.phase === 'rising'
  }

  /** True while the boat is changing shape at the surface. */
  get transforming() {
    return this.phase === 'closing' || this.phase === 'opening'
  }

  /** Why a dive cannot start right now, or null when it can. */
  blocked(context: DiveContext): DiveBlock | null {
    if (this.phase !== 'surface') return 'busy'
    if (!context.allowed) return 'mission'
    if (Math.abs(context.speed) >= maxDiveSpeed) return 'speed'
    return null
  }

  /** What the Dive/Surface button does now: 'dive', 'surface', or null while it is busy. */
  get action(): 'dive' | 'surface' | null {
    if (this.phase === 'surface') return 'dive'
    if (this.phase === 'under') return 'surface'
    return null
  }

  /** Press the button or Q. Returns what happened. */
  toggle(context: DiveContext): 'dive' | 'surface' | DiveBlock {
    if (this.phase === 'under') {
      this.phase = 'rising'
      return 'surface'
    }
    const why = this.blocked(context)
    if (why) return why
    this.phase = 'closing'
    if (this.reduced) {
      this.amount = 1
      this.phase = 'under'
    }
    return 'dive'
  }

  /** Called by the underwater scene once the boat is back at the surface. */
  surfaced() {
    if (this.phase !== 'rising') return
    this.phase = 'opening'
    if (this.reduced) {
      this.amount = 0
      this.phase = 'surface'
    }
  }

  update(dt: number) {
    const step = dt / transformSeconds
    if (this.phase === 'closing') {
      this.amount = Math.min(1, this.amount + step)
      if (this.amount >= 1) this.phase = 'under'
    } else if (this.phase === 'opening') {
      this.amount = Math.max(0, this.amount - step)
      if (this.amount <= 0) this.phase = 'surface'
    }
  }

  /** Back to the surface at once (mission restart, returning to the menu). */
  reset() {
    this.phase = 'surface'
    this.amount = 0
  }
}

/** The depth gauge text input: whole metres, never negative. */
export function depthMeters(y: number) {
  return Math.max(0, Math.round(-y))
}

// ---------------------------------------------------------------------------
// Underwater motion. The scene (deep-sea.ts) only draws what this computes.

export interface DiveHelm {
  /** Up (+1) or down (-1). */
  thrust: number
  /** Turn rate, -1..1 (positive is clockwise from above). */
  turn: number
  /** 13A: the fraction of the cruise pace the speed lever asks for (0 hover, 1 cruise). Left out: 1, as before. */
  forward?: number
}

/**
 * The dive controls (13A): a two-way stick and a speed lever. The stick turns (sideways) and climbs or descends
 * (up or down) and never means forward; the lever's notch alone sets the speed. A stick at rest holds the depth.
 */
export function diveHelm(stick: { x: number; y: number }, notch: number) {
  const vertical = Math.max(-1, Math.min(1, stick.y))
  const entry = notchTable.dive[Math.max(0, Math.min(notchTable.dive.length - 1, Math.round(notch)))]
  return {
    forward: (entry.speed ?? 0) / diveSpeed.cruise,
    vertical,
    thrust: vertical,
    turn: Math.max(-1, Math.min(1, stick.x)),
  }
}

export interface DiveWorld {
  /** The boat, in dive-local metres (start at the origin, y negative below the surface). */
  x: number
  y: number
  z: number
  heading: number
  /** The whale circles a point ahead of where the dive began. */
  whaleAngle: number
  whaleCenter: { x: number; z: number }
  /** True on a step where the boat was held at the 60 m pressure limit while asked to go deeper. */
  pressureLimit?: boolean
  /** Metres per second the boat made on the last step (13A: it can hover now). */
  speed?: number
}

/** The boat is rated to 60 m (the pressure gauge's limit); deeper takes a tethered robot (ROV). */
export const diveLimits = { top: -2.2, bottom: -60 }
/** Metres the hull keeps above the sea floor. */
export const floorClearance = 2.5
export const whale = { radius: 20, depth: -17, ahead: 55, angularSpeed: 0.08, startAngle: -1.2 }
/** Speeds in m/s: cruising, slowing near the whale, and stopped when too close to touch it. */
export const diveSpeed = { cruise: 6, near: 1, nearRange: 14, stopRange: 9, /** Photo mode (12C4): slow enough not to frighten anything. */ calm: 1.2 }

export function startDive(heading: number, depth = -3): DiveWorld {
  return {
    x: 0,
    y: depth,
    z: 0,
    heading,
    whaleAngle: whale.startAngle,
    whaleCenter: { x: Math.sin(heading) * whale.ahead, z: -Math.cos(heading) * whale.ahead },
  }
}

export function whalePosition(d: DiveWorld) {
  return {
    x: d.whaleCenter.x + whale.radius * Math.cos(d.whaleAngle),
    y: whale.depth,
    z: d.whaleCenter.z + whale.radius * Math.sin(d.whaleAngle),
  }
}

/** Metres from the boat to the whale (straight line). */
export function whaleDistance(d: DiveWorld) {
  const w = whalePosition(d)
  return Math.hypot(w.x - d.x, w.y - d.y, w.z - d.z)
}

/** Advance the dive by `dt`. Returns true once a rising boat has reached the surface. */
export function stepDive(d: DiveWorld, helm: DiveHelm, dt: number, rising = false, floorAt?: (x: number, z: number) => number, calm = false) {
  d.whaleAngle += dt * whale.angularSpeed
  const w = whalePosition(d)
  const flat = Math.hypot(w.x - d.x, w.z - d.z)
  // 13-0: only the climb is forced while rising; the helm still steers.
  const turn = helm.turn
  const thrust = rising ? 1 : helm.thrust
  d.heading += turn * dt * 0.8
  // Keep clear of the whale: slow down, then stop, before touching it.
  const asked = diveSpeed.cruise * Math.max(0, Math.min(1, helm.forward ?? 1))
  const cruise = calm && !rising ? Math.min(diveSpeed.calm, asked) : asked
  const speed = flat < diveSpeed.stopRange ? 0 : flat < diveSpeed.nearRange ? Math.min(diveSpeed.near, cruise) : cruise
  d.speed = speed
  d.x += Math.sin(d.heading) * speed * dt
  d.z -= Math.cos(d.heading) * speed * dt
  const wanted = d.y + thrust * dt * 4.5
  d.pressureLimit = !rising && thrust < 0 && wanted < diveLimits.bottom
  // The sea floor is a ceiling for how deep the boat goes: never closer than 2.5 m to it.
  const floor = floorAt ? Math.min(diveLimits.top, -(floorAt(d.x, d.z) - floorClearance)) : -Infinity
  d.y = Math.max(diveLimits.bottom, floor, Math.min(diveLimits.top, wanted))
  return rising && -d.y <= surfaceDepth
}

/** The whale-seeking helm used by tests (and available as a hint): turn towards it, match its depth. */
export function autopilot(d: DiveWorld): DiveHelm {
  const w = whalePosition(d)
  const wanted = Math.atan2(w.x - d.x, -(w.z - d.z))
  const off = Math.atan2(Math.sin(wanted - d.heading), Math.cos(wanted - d.heading))
  return { turn: Math.max(-1, Math.min(1, off * 2)), thrust: Math.max(-1, Math.min(1, (w.y - d.y) / 3)) }
}
