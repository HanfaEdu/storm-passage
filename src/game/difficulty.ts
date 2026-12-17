// Difficulty levels. Pure: every other module reads its numbers from here, so the
// whole game can be tuned in one place.
export type Difficulty = 'mudah' | 'normal' | 'sulit'

export const difficulties: readonly Difficulty[] = ['mudah', 'normal', 'sulit']
export const defaultDifficulty: Difficulty = 'mudah'

export const isDifficulty = (value: unknown): value is Difficulty => difficulties.includes(value as Difficulty)

export interface DifficultyRules {
  /** Multiplier on hull damage. */
  hullDamage: number
  /** Whether a quiet, slow boat mends its hull on its own. */
  autoRepair: boolean
  /** 12B: how much of the sail trim the game does for the player (1 = all of it). */
  windAssist: number
  /** 12D: seconds for a lightning-round answer; null = no limit. */
  quizTimer: number | null
  /** 12C: multiplier on how many hazards a mission places. */
  hazardDensity: number
  /** Whether the goal arrow and the marker on the card are shown (compass and radar always are). */
  showGoalArrow: boolean
  /** Whether a failed run can start again from the last checkpoint. */
  checkpoints: boolean
  /** How many checkpoints one mission saves; later ones are not kept once the limit is reached. */
  maxCheckpoints: number
  /** Multiplier on the score of a finished mission. */
  scoreMultiplier: number
}

const rules: Record<Difficulty, DifficultyRules> = {
  mudah: {
    hullDamage: 0.6,
    autoRepair: true,
    windAssist: 1,
    quizTimer: null,
    hazardDensity: 0.6,
    showGoalArrow: true,
    checkpoints: true,
    maxCheckpoints: Infinity,
    scoreMultiplier: 1,
  },
  normal: {
    hullDamage: 1,
    autoRepair: false,
    windAssist: 0.5,
    quizTimer: 20,
    hazardDensity: 1,
    showGoalArrow: true,
    checkpoints: true,
    maxCheckpoints: Infinity,
    scoreMultiplier: 1.25,
  },
  sulit: {
    hullDamage: 1.4,
    autoRepair: false,
    windAssist: 0,
    quizTimer: 12,
    hazardDensity: 1.3,
    showGoalArrow: false,
    checkpoints: true,
    maxCheckpoints: 1,
    scoreMultiplier: 1.5,
  },
}

/** The rules of a level; an unknown name gets the friendly ones. */
export function rulesFor(difficulty: Difficulty | string): DifficultyRules {
  return rules[isDifficulty(difficulty) ? difficulty : defaultDifficulty]
}
