// Wind and the sail. Pure logic: no DOM, no WebGL, so it can be tested on its own.
//
// Angles follow the boat's heading: 0 is the bow, positive turns to starboard. `from` is the
// direction the wind comes FROM, like a compass wind ("north wind" blows from the north).
import { clamp, randomStream, smooth } from './math.ts'

export interface Wind {
  /** Direction the wind comes from, radians, same convention as the boat's heading. */
  from: number
  /** Steady speed, m/s. */
  speed: number
  /** Extra speed of the gust happening right now, m/s (0 between gusts). */
  gust: number
}

export interface WindSpec {
  from: number
  speed: number
  /** The direction drifts by up to ±20° every 40–90 s. */
  shifts?: boolean
}

export type SailZone = 'luff' | 'close' | 'beam' | 'broad' | 'run'

const rad = (d: number) => (d * Math.PI) / 180
/** Wind speed that counts as "moderate": the sail reaches its rated pace in it. */
export const windRef = 8
/**
 * Throttle (in the helm's own units) a fully open sail gives on a beam reach in moderate wind.
 * 0.684 settles at 1.15 × the pace of the old cruise throttle (0.54), see `test/sail-speed.test.mjs`.
 */
export const sailMax = 0.684

/** Fold any angle to -π..π. */
export function wrapPi(a: number) {
  const t = (a + Math.PI) % (2 * Math.PI)
  return (t < 0 ? t + 2 * Math.PI : t) - Math.PI
}

/** True wind angle: how far off the bow the wind comes from, 0 (dead ahead) to π (dead astern). */
export function trueWindAngle(from: number, heading: number) {
  return Math.abs(wrapPi(from - heading))
}

/** Edge of the dead zone. `assist` (0..1) is the difficulty's wind assist: 40° down to 25°. */
export function deadAngle(assist = 0, trim = 0) {
  return Math.max(rad(12), rad(40 - 15 * clamp(assist, 0, 1)) - Math.max(0, trim))
}

/** Pairs of (angle, force), joined with smooth steps so there are no jumps. */
function nodes(assist: number, trim: number): [number, number][] {
  const d = deadAngle(assist, trim)
  return [
    [0, 0],
    [d, 0],
    [d + rad(8), 0.55],
    [d + rad(18), 0.55],
    [rad(72), 1],
    [rad(108), 1],
    [rad(128), 0.85],
    [rad(152), 0.85],
    [rad(168), 0.7],
    [Math.PI, 0.7],
  ]
}

/**
 * How much of its rated push the sail gives when the wind is `twa` radians off the bow (0..π, the sign is
 * ignored). Head to wind it does nothing; the beam is fastest. With `assist` the dead zone is narrower and the
 * sail never gives less than 0.35 × assist, so a beginner cannot get stuck.
 */
export function sailForce(twa: number, assist = 0, trim = 0) {
  const a = clamp(Math.abs(wrapPi(twa)), 0, Math.PI)
  const n = nodes(assist, trim)
  let force = 0.7
  for (let i = 1; i < n.length; i++) {
    if (a <= n[i][0]) {
      const [a0, f0] = n[i - 1]
      const [a1, f1] = n[i]
      force = f0 + (f1 - f0) * smooth(a0, a1, a)
      break
    }
  }
  return Math.max(force, 0.35 * clamp(assist, 0, 1))
}

export function sailZone(twa: number, assist = 0, trim = 0): SailZone {
  const a = Math.abs(wrapPi(twa))
  if (a < deadAngle(assist, trim)) return 'luff'
  if (a < rad(60)) return 'close'
  if (a < rad(120)) return 'beam'
  if (a < rad(160)) return 'broad'
  return 'run'
}

/** 1 when the sail flaps uselessly, 0 when it is full. Drives the sail shader and the flapping sound. */
export function sailLuff(twa: number, assist = 0, trim = 0) {
  return 1 - smooth(0, 0.5, sailForce(twa, assist, trim))
}

/** The sail gives a little in a flat calm and tops out in a gale. */
export function windFactor(speed: number) {
  return clamp(0.35 + 0.65 * (speed / windRef), 0.35, 1.25)
}

export interface SailPush {
  twa: number
  force: number
  /** Throttle at fully open sail, to be scaled by how wide the player opens it. */
  push: number
  zone: SailZone
  luff: number
}

/** `gear` is the shipyard's Woven Sail (12E): a push multiplier and radians off the dead zone. Both neutral by default. */
export function sailPush(wind: Wind, heading: number, assist = 0, gear: { gain: number; trim: number } = { gain: 1, trim: 0 }): SailPush {
  const twa = trueWindAngle(wind.from, heading)
  const force = sailForce(twa, assist, gear.trim)
  return {
    twa,
    force,
    push: sailMax * force * windFactor(wind.speed + wind.gust) * gear.gain,
    zone: sailZone(twa, assist, gear.trim),
    luff: sailLuff(twa, assist, gear.trim),
  }
}

const shiftRange = rad(20)
const shiftSeconds = 12

/**
 * A wind that drifts and gusts on a schedule drawn from a seed, so a test (or a retry of a mission) sees the
 * same wind. Events are drawn when their time comes, not per frame, so the frame rate does not change it.
 */
export class WindField {
  private t = 0
  private readonly shiftDraw: () => number
  private readonly gustDraw: () => number
  private shiftStart = 0
  private shiftFrom = 0
  private shiftTo = 0
  private nextShift: number
  private gustStart = 0
  private gustLength = 0
  private gustAmplitude = 0
  private nextGust: number

  private readonly spec: WindSpec

  constructor(seed: number, spec: WindSpec) {
    this.spec = spec
    this.shiftDraw = randomStream(seed * 2 + 1)
    this.gustDraw = randomStream(seed * 2 + 2)
    this.nextShift = this.range(this.shiftDraw, 40, 90)
    this.nextGust = this.range(this.gustDraw, 4, 10)
  }

  private range(draw: () => number, lo: number, hi: number) {
    return lo + (hi - lo) * draw()
  }

  private offsetAt(t: number) {
    const s = smooth(this.shiftStart, this.shiftStart + shiftSeconds, t)
    return this.shiftFrom + (this.shiftTo - this.shiftFrom) * s
  }

  update(dt: number) {
    this.t += dt
    while (this.spec.shifts && this.t >= this.nextShift) {
      const at = this.nextShift
      this.shiftFrom = this.offsetAt(at)
      this.shiftTo = (this.shiftDraw() * 2 - 1) * shiftRange
      this.shiftStart = at
      this.nextShift = at + this.range(this.shiftDraw, 40, 90)
    }
    while (this.t >= this.nextGust) {
      this.gustStart = this.nextGust
      this.gustLength = this.range(this.gustDraw, 3, 6)
      this.gustAmplitude = this.spec.speed * this.range(this.gustDraw, 0.15, 0.4)
      this.nextGust = this.gustStart + this.gustLength + this.range(this.gustDraw, 5, 12)
    }
  }

  get state(): Wind {
    const k = (this.t - this.gustStart) / this.gustLength
    const gust = this.gustLength > 0 && k >= 0 && k <= 1 ? this.gustAmplitude * Math.sin(Math.PI * k) ** 2 : 0
    return {
      from: this.spec.from + (this.spec.shifts ? this.offsetAt(this.t) : 0),
      speed: this.spec.speed,
      gust,
    }
  }
}
