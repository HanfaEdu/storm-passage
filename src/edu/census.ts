// The reef census (12C4): count one kind of fish for 60 seconds in a healthy plot and in a bleached one, then compare.
// Pure: the game shows the counter and the graph.
import type { Health } from '../world/reef.ts'

export const censusSeconds = 60

/** How close a count is to the true number of fish. */
export type Accuracy = 'tepat' | 'dekat' | 'meleset'

export function accuracy(counted: number, truth: number): Accuracy {
  const off = Math.abs(counted - truth)
  if (off <= Math.max(1, Math.round(truth * 0.1))) return 'tepat'
  if (off <= Math.max(2, Math.round(truth * 0.3))) return 'dekat'
  return 'meleset'
}

export interface PlotResult {
  counted: number
  truth: number
}

/** What the student has counted so far, by kind of plot. */
export type CensusTable = Partial<Record<Health, PlotResult>>

export const plotsDone = (t: CensusTable) => (t.sehat ? 1 : 0) + (t.memutih ? 1 : 0)

/** The conclusion the student's own numbers support: needs both plots. */
export type Conclusion = 'sehat-lebih-banyak' | 'memutih-lebih-banyak' | 'sama'

export function conclusion(t: CensusTable): Conclusion | null {
  if (!t.sehat || !t.memutih) return null
  const a = t.sehat.counted
  const b = t.memutih.counted
  if (Math.abs(a - b) <= 1) return 'sama'
  return a > b ? 'sehat-lebih-banyak' : 'memutih-lebih-banyak'
}

/** Bar heights 0..1 for the graph, the larger count being 1. */
export function bars(t: CensusTable): { health: Health; counted: number; height: number }[] {
  const rows = (['sehat', 'memutih'] as const).flatMap((h) => (t[h] ? [{ health: h, counted: t[h]!.counted }] : []))
  const top = Math.max(1, ...rows.map((r) => r.counted))
  return rows.map((r) => ({ ...r, height: r.counted / top }))
}

/** A running census: counts taps until the time is up. */
export class Census {
  counted = 0
  elapsed = 0
  readonly health: Health
  readonly truth: number
  constructor(health: Health, truth: number) {
    this.health = health
    this.truth = truth
  }
  get done() {
    return this.elapsed >= censusSeconds
  }
  get left() {
    return Math.max(0, censusSeconds - this.elapsed)
  }
  tap() {
    if (!this.done) this.counted++
  }
  untap() {
    if (!this.done) this.counted = Math.max(0, this.counted - 1)
  }
  update(dt: number) {
    this.elapsed = Math.min(censusSeconds, this.elapsed + dt)
    return this.done
  }
  result(): PlotResult {
    return { counted: this.counted, truth: this.truth }
  }
}
