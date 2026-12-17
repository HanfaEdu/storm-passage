// "Penjaga Selat" (12D7): the deciding round at the end of a chapter. Rapid questions through answer gates; every
// wrong answer calls one marked big wave, every right one pushes the storm back. Pure rules; main.ts runs it.
import type { Difficulty } from './difficulty.ts'

/** Topics the guard questions come from (short choice questions that fit on gates). */
export const straitPools = ['kompas', 'cuaca', 'angin', 'laut', 'nusantara', 'bunyi'] as const

export interface StraitPlan {
  /** How many questions are asked. */
  questions: number
  /** Height of a called wave as a share of the usual big wave. */
  waveScale: number
}

/** Easy: 3 questions and waves at 60%; the other levels ask all of them at full height. */
export function straitPlan(level: Difficulty, questions: number): StraitPlan {
  const n = Math.max(1, Math.floor(questions))
  return level === 'mudah' ? { questions: Math.min(3, n), waveScale: 0.6 } : { questions: n, waveScale: 1 }
}

/** How far the storm has been pushed back (0 = full storm, 1 = clear) after `right` right answers out of `total`. */
export function stormBack(right: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(1, Math.max(0, right / total))
}

/** The pool for question `i` (0-based): the guard rotates through topics, so five questions are five topics. */
export const straitPool = (i: number) => straitPools[((i % straitPools.length) + straitPools.length) % straitPools.length]

/** Which side the called wave comes from, alternating so the player must look, in radians off the bow. */
export const straitWaveSide = (i: number) => (i % 2 === 0 ? 0.5 : -0.5)

/** Seconds before a called wave arrives. */
export const straitWaveEta = 28
