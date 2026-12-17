// The warning before a rogue wave, and the "Tembus ombak!" reward for taking it head on. Pure logic.
import { intoWaveLimit } from './mission-runner.ts'

export const warningSeconds = 6
/** How fast the crest line travels, m/s (see `RogueWave.update`). */
export const waveSpeed = 29
export const throughBonus = 100

export interface WaveSample {
  /** Metres behind the crest line: negative while it is still to come. */
  d: number
  active: boolean
  /** The direction the wave comes from, in the boat's heading convention. */
  bearing: number
}

export interface WaveBoat {
  heading: number
  speed: number
}

const wrap = (a: number) => {
  const t = (a + Math.PI) % (2 * Math.PI)
  return (t < 0 ? t + 2 * Math.PI : t) - Math.PI
}

/** Seconds until the crest reaches the boat, or null when it is not coming (or has passed). */
export function waveEta(s: WaveSample, boat: WaveBoat) {
  if (!s.active || s.d >= 0) return null
  const closing = waveSpeed + boat.speed * Math.cos(boat.heading - s.bearing)
  return closing > 1 ? -s.d / closing : null
}

export type WaveEvent =
  | { type: 'warning'; eta: number; /** Where the wave comes from relative to the bow, radians, positive to starboard. */ rel: number }
  | { type: 'passed'; into: boolean }

/** Watches one wave at a time: a warning once, then a verdict when the crest arrives. */
export class WaveWatcher {
  private warned = false
  private last: number | null = null

  update(_dt: number, s: WaveSample, boat: WaveBoat): WaveEvent[] {
    const events: WaveEvent[] = []
    if (!s.active) {
      this.warned = false
      this.last = null
      return events
    }
    const eta = waveEta(s, boat)
    if (eta !== null && eta <= warningSeconds && !this.warned) {
      this.warned = true
      events.push({ type: 'warning', eta, rel: wrap(s.bearing - boat.heading) })
    }
    if (this.last !== null && this.last < 0 && s.d >= 0) {
      events.push({ type: 'passed', into: Math.abs(wrap(boat.heading - s.bearing)) <= intoWaveLimit })
      this.warned = false
    }
    this.last = s.d
    return events
  }
}
