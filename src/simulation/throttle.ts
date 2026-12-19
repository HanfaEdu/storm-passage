// 13A: the throttle lever and the rudder spring. Pure logic, no DOM and no three.js.
//
// A lever has a few notches and STAYS at the last one when the thumb is lifted. The boat stops only at the
// Stop notch. Turning never takes thrust away.
import { clamp } from './math.ts'
import type { Helm } from './vessel.ts'

export type ThrottleMode = 'engine' | 'sail' | 'dive'

export interface Notch {
  /** String key suffix: `notch.<mode>.<id>`. */
  id: string
  /** What the helm gets (engine: -1..1, sail: sail opening 0..1, dive: fraction of the cruise pace). */
  thrust: number
  /** Dive only: metres per second. */
  speed?: number
}

/** Engine: reverse, stop, slow, medium, full. Sail: furled, 1/4, 1/2, 3/4, full. Dive: still, slow, medium, fast. */
export const notchTable: Record<ThrottleMode, readonly Notch[]> = {
  engine: [
    { id: 'reverse', thrust: -0.5 },
    { id: 'stop', thrust: 0 },
    { id: 'slow', thrust: 0.35 },
    { id: 'medium', thrust: 0.65 },
    { id: 'full', thrust: 1 },
  ],
  sail: [
    { id: 'furled', thrust: 0 },
    { id: 'quarter', thrust: 0.25 },
    { id: 'half', thrust: 0.5 },
    { id: 'three', thrust: 0.75 },
    { id: 'full', thrust: 1 },
  ],
  dive: [
    { id: 'still', thrust: 0, speed: 0 },
    { id: 'slow', thrust: 0.2, speed: 1.2 },
    { id: 'medium', thrust: 0.5, speed: 3 },
    { id: 'fast', thrust: 1, speed: 6 },
  ],
}

/** Where each lever starts: slow under engine, three quarters under sail (the old cruise), slow under water. */
export const defaultNotch: Record<ThrottleMode, number> = { engine: 2, sail: 3, dive: 1 }

export const notchCount = (mode: ThrottleMode) => notchTable[mode].length

/** One notch up (+1) or down (-1), stopping at the ends. */
export function stepNotch(current: number, direction: number, count: number) {
  return clamp(Math.round(current) + Math.sign(direction), 0, count - 1)
}

/** The notch under a finger: `y` pixels from the top of a track `height` pixels tall (the top is the highest notch). */
export function notchFromY(y: number, height: number, count: number) {
  if (count <= 1 || height <= 0) return 0
  const fraction = 1 - clamp(y / height, 0, 1)
  return clamp(Math.round(fraction * (count - 1)), 0, count - 1)
}

export function thrustOf(notch: number, mode: ThrottleMode) {
  const table = notchTable[mode]
  return table[clamp(Math.round(notch), 0, table.length - 1)].thrust
}

/** The helm for a lever at `notch` and a rudder at `steer` (-1..1). The throttle is manual: no automatic cruise. */
export function leverHelm(notch: number, steer: number, mode: ThrottleMode): Helm {
  return { thrust: thrustOf(notch, mode), turn: clamp(steer, -1, 1), manual: true }
}

/** Seconds the rudder takes to come back to centre once the finger is gone. */
export const steerReturn = 0.25

/** The rudder: held while a finger is down, then back to centre in `steerReturn` seconds. */
export function steerSpring(value: number, dt: number, held: boolean) {
  if (held) return value
  const step = dt / steerReturn
  return Math.abs(value) <= step ? 0 : value - Math.sign(value) * step
}

/** A lever with notches. It remembers its notch when the finger is lifted. */
export class Lever {
  notch: number
  mode: ThrottleMode
  constructor(mode: ThrottleMode) {
    this.mode = mode
    this.notch = defaultNotch[mode]
  }
  get count() {
    return notchCount(this.mode)
  }
  /** Change what the lever means (engine, sail or dive); it goes to that mode's starting notch. */
  setMode(mode: ThrottleMode) {
    if (mode === this.mode) return
    this.mode = mode
    this.notch = defaultNotch[mode]
  }
  grab(y: number, height: number) {
    this.notch = notchFromY(y, height, this.count)
  }
  move(y: number, height: number) {
    this.grab(y, height)
  }
  /** Lifting the finger changes nothing: that is the point of the lever. */
  release() {}
  /** A tap above the knob (+1) raises the lever one notch; a tap below it (-1) lowers it. */
  tap(direction: number) {
    this.notch = stepNotch(this.notch, direction, this.count)
  }
  /** One notch with a key: up (+1) or down (-1). */
  step(direction: number) {
    this.tap(direction)
  }
  thrust() {
    return thrustOf(this.notch, this.mode)
  }
}
