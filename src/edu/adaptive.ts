// Questions that follow the player's ability (12D6). Pure logic: picks the next question from a topic's pool.
import type { Soal } from './quiz.ts'

export type Level = 1 | 2 | 3

export interface PickOptions {
  /** Ids already asked in this mission: never repeated. */
  used: ReadonlySet<string>
  /** Ids the player missed on the first try in earlier missions, oldest first. */
  review?: readonly string[]
  /** Whether a review question has already been given in this mission (at most one). */
  reviewGiven?: boolean
  random?: () => number
}

/** Start level for a difficulty: Mudah 1, Normal and Sulit 2. */
export const startLevel = (difficulty: string): Level => (difficulty === 'mudah' ? 1 : 2)

export class Adaptive {
  level: Level
  /** Right answers in a row on the first try, since the last change of level. */
  private run = 0

  constructor(start: Level) {
    this.level = start
  }

  /** Two first-try rights in a row move up one level; one miss moves down one. */
  record(firstTry: boolean) {
    if (firstTry) {
      this.run++
      if (this.run >= 2) {
        this.run = 0
        if (this.level < 3) this.level = (this.level + 1) as Level
      }
    } else {
      this.run = 0
      if (this.level > 1) this.level = (this.level - 1) as Level
    }
  }
}

/**
 * The next question from `pool` for `level`. A review question (missed before) comes first, once per mission. Otherwise
 * a question of this level; if none is left, the nearest level that has one. Returns undefined when the pool is used up.
 */
export function pick(pool: readonly Soal[], level: Level, o: PickOptions): { soal: Soal; review: boolean } | undefined {
  const random = o.random ?? Math.random
  const free = pool.filter((s) => !o.used.has(s.id))
  if (!free.length) return undefined
  if (!o.reviewGiven && o.review?.length) {
    for (const id of o.review) {
      const s = free.find((x) => x.id === id)
      if (s) return { soal: s, review: true }
    }
  }
  for (const d of [0, 1, -1, 2, -2]) {
    const lv = level + d
    if (lv < 1 || lv > 3) continue
    const here = free.filter((s) => s.tingkat === lv)
    if (here.length) return { soal: here[Math.min(here.length - 1, Math.floor(random() * here.length))], review: false }
  }
  return undefined
}
