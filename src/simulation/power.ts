// The two ways to move: sail (free, follows the wind) and the electric engine (any heading, drains the
// battery). The solar panels on the sails charge the battery under sail. Pure logic: no DOM, no WebGL.
import { clamp } from './math.ts'

export type PowerMode = 'sail' | 'engine'

/** Battery fraction used per second at full throttle: empty in 90 s. */
export const engineDrain = 1 / 90
/** Below this the engine will not start. */
export const startMinimum = 0.03

/** Solar charge in battery fraction per second: +0.4% in calm weather, +0.1% in a storm. */
export const solarRate = (calm: number, charge = 1) => (0.001 + 0.003 * clamp(calm, 0, 1)) * charge

export interface PowerInput {
  /** Engine throttle this frame (−1..1; only the positive part uses power). */
  load: number
  /** Weather calm, 0 (storm) to 1 (clear). */
  calm: number
}

export class Power {
  mode: PowerMode = 'sail'
  battery: number
  /** True while the panels are adding charge. */
  charging = false
  /** The shipyard's Solar Battery (12E): how long a full battery lasts and how fast the panels charge. 1 = the base boat. */
  capacity = 1
  charge = 1

  constructor(battery = 1) {
    this.battery = clamp(battery, 0, 1)
  }

  /** Switch mode. Starting the engine with a flat battery is refused; returns whether the mode took. */
  setMode(mode: PowerMode) {
    if (mode === 'engine' && this.battery <= startMinimum) return false
    this.mode = mode
    return true
  }

  toggle(): PowerMode {
    this.setMode(this.mode === 'sail' ? 'engine' : 'sail')
    return this.mode
  }

  /** Advance the battery. Returns 'empty' on the frame the engine runs out (the mode drops back to sail). */
  update(dt: number, input: PowerInput): 'empty' | null {
    this.charging = false
    if (this.mode === 'engine') {
      this.battery = Math.max(0, this.battery - (Math.max(0, input.load) * engineDrain * dt) / this.capacity)
      if (this.battery <= 0) {
        this.mode = 'sail'
        return 'empty'
      }
      return null
    }
    const before = this.battery
    this.battery = Math.min(1, this.battery + solarRate(input.calm, this.charge) * dt)
    this.charging = this.battery > before
    return null
  }

  /** A new run, or a restart from a checkpoint: sail mode and at least `floor` of the battery. */
  restart(floor = 0.5) {
    this.mode = 'sail'
    this.battery = Math.max(this.battery, clamp(floor, 0, 1))
    this.charging = false
  }
}
