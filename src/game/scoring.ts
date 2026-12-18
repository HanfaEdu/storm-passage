// Stars and score for a finished mission. Pure: the runner and the result screen both use it.
import { rulesFor, type Difficulty } from './difficulty.ts'

/** The mission's own goal, the third star. */
export type BonusDef =
  | { kind: 'hull'; min: number }
  | { kind: 'quiz-first-try'; min: number }
  | { kind: 'no-engine' }
  | { kind: 'no-assist' }
  | { kind: 'collect'; n: number }
  /** 12C4: not one animal was frightened by the boat. */
  | { kind: 'no-scare' }
  /** 12F: the fragile cargo arrives with at least `min` of 100 left. */
  | { kind: 'cargo'; min: number }
  /** 12F: the sonar profile has at least `min` separate readings. */
  | { kind: 'pings'; min: number }
  /** 12F: the run is quicker than the ghost ship's. */
  | { kind: 'beat-ghost' }

/** What a finished run looked like. */
export interface RunStats {
  time: number
  hull: number
  /** Questions answered right on the first try. */
  firstTry: number
  /** Longest run of first-try answers. */
  combo: number
  /** 12B: the engine was switched on at some point. */
  engineUsed: boolean
  /** Navigation help was asked for. */
  assistUsed: boolean
  /** 12C: things picked up. */
  collected: number
  /** Extra points earned in the run, e.g. riding through a big wave (12C). */
  bonus?: number
  /** 12C4: times the boat frightened sea life. */
  scares?: number
  /** 12F: cargo left (0..100), separate sonar readings, and whether the ghost was beaten. */
  cargo?: number
  pings?: number
  ghostBeaten?: boolean
}

export type Goals = [boolean, boolean, boolean]

export const checkpointPenalty = 200

export function bonusMet(bonus: BonusDef, s: RunStats): boolean {
  switch (bonus.kind) {
    case 'hull':
      return s.hull >= bonus.min
    case 'quiz-first-try':
      return s.firstTry >= bonus.min
    case 'no-engine':
      return !s.engineUsed
    case 'no-assist':
      return !s.assistUsed
    case 'collect':
      return s.collected >= bonus.n
    case 'no-scare':
      return (s.scares ?? 0) === 0
    case 'cargo':
      return (s.cargo ?? 0) >= bonus.min
    case 'pings':
      return (s.pings ?? 0) >= bonus.min
    case 'beat-ghost':
      return s.ghostBeaten === true
  }
}

/** ⭐1 finished (always), ⭐2 on time, ⭐3 the mission's own goal. */
export function evaluateGoals(def: { par: number; bonus: BonusDef }, s: RunStats): Goals {
  return [true, s.time <= def.par, bonusMet(def.bonus, s)]
}

export const starsFrom = (goals: readonly boolean[]) => goals.filter(Boolean).length

/**
 * 1000 + time under par × 5 + hull × 3 + combo × 50 + collected × 25, times the
 * level's multiplier; starting again from a checkpoint costs 200.
 */
export function scoreFor(
  def: { par: number },
  s: RunStats,
  difficulty: Difficulty,
  options: { fromCheckpoint?: boolean } = {},
): number {
  const raw = 1000 + Math.max(0, def.par - s.time) * 5 + s.hull * 3 + s.combo * 50 + s.collected * 25 + (s.bonus ?? 0)
  const scaled = Math.round(raw * rulesFor(difficulty).scoreMultiplier)
  return Math.max(0, scaled - (options.fromCheckpoint ? checkpointPenalty : 0))
}

/** Longest run of `true`. */
export function longestStreak(flags: readonly boolean[]) {
  let best = 0
  let run = 0
  for (const f of flags) {
    run = f ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}
