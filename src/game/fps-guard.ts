import type { Level } from './quality.ts'

// Watches real frame times. It only reports; the caller decides what to do,
// so the game never lowers quality without the player knowing.
export type Verdict = 'suggest-lower' | 'shrink' | null

export interface FpsOptions {
  windowSeconds?: number
  graceSeconds?: number
  suggestBelow?: number
  shrinkBelow?: number
  maxShrinks?: number
}

export class FpsGuard {
  private readonly window: number
  private readonly grace: number
  private readonly suggestBelow: number
  private readonly shrinkBelow: number
  private readonly maxShrinks: number
  private frames: number[] = []
  private covered = 0
  private played = 0
  private suggested = false
  private shrinks = 0
  private readonly level: Level

  constructor(
    level: Level,
    { windowSeconds = 6, graceSeconds = 3, suggestBelow = 24, shrinkBelow = 20, maxShrinks = 2 }: FpsOptions = {},
  ) {
    this.level = level
    this.window = windowSeconds
    this.grace = graceSeconds
    this.suggestBelow = suggestBelow
    this.shrinkBelow = shrinkBelow
    this.maxShrinks = maxShrinks
  }

  /**
   * Feed the real time of each drawn frame, in seconds. Pass `active = false`
   * while paused or hidden. A gap over 1.5 s is a stall (tab switch, debugger),
   * not a speed measurement, and is skipped.
   */
  sample(dt: number, active = true): Verdict {
    if (!active || !(dt > 0) || dt > 1.5) return null
    this.played += dt
    if (this.played <= this.grace) return null
    this.frames.push(dt)
    this.covered += dt
    while (this.covered - this.frames[0] >= this.window) this.covered -= this.frames.shift()!
    // Judge only a full window, so one early hitch cannot trip it.
    if (this.covered < this.window) return null
    const fps = this.fps
    // Medium and high only ever suggest a lighter level.
    if (this.level === 'medium' || this.level === 'high') {
      if (!this.suggested && fps < this.suggestBelow) {
        this.suggested = true
        return 'suggest-lower'
      }
      return null
    }
    if (fps >= this.shrinkBelow) return null
    if (this.shrinks < this.maxShrinks) {
      this.shrinks++
      // Measure again from scratch to see whether the smaller image helped.
      this.frames = []
      this.covered = 0
      return 'shrink'
    }
    // Low has shrunk the image twice and is still under 20 fps: offer the
    // lightest level, once. The lightest level itself has nowhere lower to go.
    if (this.level === 'low' && !this.suggested) {
      this.suggested = true
      return 'suggest-lower'
    }
    return null
  }

  /** Average frames per second over the current window. */
  get fps() {
    return this.covered > 0 ? this.frames.length / this.covered : 0
  }
}
