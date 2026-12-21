// Questions that follow the player's ability (12D6). Pure logic: picks the next question from a topic's pool.
import { formOf, type Bentuk } from './forms.ts'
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
  /** 13C: the run number each question (or generator) last came up in; absent means it never did. */
  seen?: Readonly<Record<string, number>>
  /** 13C: the current run number (rises each time a mission starts). */
  run?: number
  /** 13C: the form of the question asked just before, to vary the form. */
  lastForm?: Bentuk
  /** 13C: the id of a generator of the same concept: drawn as one more candidate, always a fresh question. */
  gen?: string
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

/** Either a bank question (`soal`) or the id of a generator to make one from (`gen`). */
export interface Picked {
  soal?: Soal
  gen?: string
  review: boolean
  fresh: boolean
}

interface Candidate {
  key: string
  tingkat: number | undefined
  form: Bentuk | undefined
  soal?: Soal
}

/**
 * The next question for a slot: `pool` plus, if `o.gen` is set, a generator as one more candidate. Order of preference:
 * 1. a review question (missed before), once per mission;
 * 2. one that never came up, else the one that came up longest ago (when a history `o.seen` is given);
 * 3. a form unlike the last one;
 * 4. the player's level, else the nearest level.
 * Returns undefined when nothing is left (a generator is never used up).
 */
export function pickSlot(pool: readonly Soal[], level: Level, o: PickOptions): Picked | undefined {
  const random = o.random ?? Math.random
  const free = pool.filter((s) => !o.used.has(s.id))
  if (!o.reviewGiven && o.review?.length) {
    for (const id of o.review) {
      const s = free.find((x) => x.id === id)
      if (s) return { soal: s, review: true, fresh: false }
    }
  }
  let candidates: Candidate[] = free.map((s) => ({ key: s.id, tingkat: s.tingkat, form: formOf(s), soal: s }))
  if (o.gen) candidates.push({ key: o.gen, tingkat: undefined, form: undefined })
  if (!candidates.length) return undefined
  const lastSeen = (c: Candidate) => o.seen?.[c.key]
  if (o.seen) {
    const rank = (c: Candidate) => lastSeen(c) ?? -Infinity
    const best = Math.min(...candidates.map(rank))
    candidates = candidates.filter((c) => rank(c) === best)
  }
  if (o.lastForm) {
    const other = candidates.filter((c) => c.form !== o.lastForm)
    if (other.length) candidates = other
  }
  const choose = (list: Candidate[]): Picked => {
    const c = list[Math.min(list.length - 1, Math.floor(random() * list.length))]
    const fresh = o.seen ? lastSeen(c) === undefined : false
    return c.soal ? { soal: c.soal, review: false, fresh } : { gen: c.key, review: false, fresh }
  }
  for (const d of [0, 1, -1, 2, -2]) {
    const lv = level + d
    if (lv < 1 || lv > 3) continue
    const here = candidates.filter((c) => c.tingkat === lv || c.tingkat === undefined)
    if (here.length) return choose(here)
  }
  return undefined
}

/**
 * The next question from `pool` for `level`. A review question (missed before) comes first, once per mission. With a
 * history (13C), a question that never came up beats one that did, and the longest-ago comes first. Otherwise a question
 * of this level; if none is left, the nearest level that has one. Returns undefined when the pool is used up.
 */
export function pick(pool: readonly Soal[], level: Level, o: PickOptions): { soal: Soal; review: boolean; fresh: boolean } | undefined {
  const r = pickSlot(pool, level, { ...o, gen: undefined })
  return r && r.soal ? { soal: r.soal, review: r.review, fresh: r.fresh } : undefined
}
