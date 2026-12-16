// How far the storm has cleared: 0 is the full storm, 1 is the starry sky after it.
// Pure; the game feeds it a target and reads `value` each frame.
import { damp } from '../simulation/math.ts'

export type WeatherSetting = 'storm' | 'calm'

/** Seconds for the sky to change by about two thirds of the way. */
export const clearingSeconds = 5

export class Weather {
  /** Where the sky is heading, 0..1. */
  target = 0
  /** Where the sky is now, 0..1. */
  value = 0

  update(dt: number) {
    // Slow, but never frozen: a long pause must not leave half a storm behind.
    this.value = damp(this.value, this.target, 1 / clearingSeconds, Math.max(0, dt))
    if (Math.abs(this.value - this.target) < 0.002) this.value = this.target
  }

  /** Jump straight to a state, for a fresh start or a screenshot. */
  snap(value: number) {
    this.target = this.value = Math.min(1, Math.max(0, value))
  }

  /** The thunderstorm is over once the sky has mostly cleared. */
  get lightningAllowed() {
    return this.value < 0.35
  }

  /** Rain is thinning as the sky clears. */
  get rain() {
    return 1 - this.value
  }
}

/**
 * Which sky a play session wants. A mission says so itself; free roam follows the setting;
 * finishing the last storm mission clears the sky until the next session starts.
 */
export function wantedCalm(options: {
  mission: { calm?: boolean } | null
  setting: WeatherSetting
  stormOver: boolean
}) {
  if (options.mission) return options.mission.calm === true || options.stormOver ? 1 : 0
  return options.setting === 'calm' || options.stormOver ? 1 : 0
}
