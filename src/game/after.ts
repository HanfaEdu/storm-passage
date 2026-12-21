// After the campaign (13E): when the new modes open, which mission an id names, Topic Practice, Expert Mode and the badges.
// Everything here is built from the ordinary `MissionDef`; nothing is a new kind of mission. Pure: no DOM, no Three.js.
import { generatorByKonsep } from '../edu/generators.ts'
import { daysSailed, practiceRound } from './after-state.ts'
import { chapters } from './campaign.ts'
import { dailyMission, dailySeedOf } from './daily.ts'
import { missionById, type MissionDef, type ObjectiveDef } from './missions.ts'
import type { Progress } from './progress.ts'
import { remixById } from './remix.ts'

/** The chapter whose end opens the new modes: the last one, the sea floor. */
export const finalChapter = chapters.length - 1

/** True when every mission of the last chapter is finished, or when the teacher opens everything (`?guru=1`). */
export function afterOpen(p: Pick<Progress, 'best'>, guru = false): boolean {
  return guru || chapters[finalChapter].missions.every((id) => !!p.best[id])
}

// ── Topic Practice ──

/** The number of the practice mission's texts (`m102.*`). */
export const practiceNumber = 102

export const practiceId = (topic: string, seed: number) => `latihan-${topic}-${seed}`
export function practiceOf(id: string): { topic: string; seed: number } | null {
  const m = /^latihan-([a-z0-9]+)-(\d{1,10})$/.exec(id)
  return m ? { topic: m[1], seed: Number(m[2]) } : null
}

/**
 * The ideas of a topic in the order practice takes them: those with a generator first (their numbers change every time),
 * then the others by name. A topic with no tagged ideas gives an empty list: its questions are drawn from the whole topic.
 */
export function practiceConcepts(soal: readonly { konsep?: string }[]): string[] {
  const all = [...new Set(soal.map((s) => s.konsep).filter((k): k is string => !!k))].sort()
  return [...all.filter((k) => generatorByKonsep(k)), ...all.filter((k) => !generatorByKonsep(k))]
}

/** The idea of the `n`-th gate (from 0): the list is taken round and round. */
export const practiceKonsep = (concepts: readonly string[], n: number): string | undefined => (concepts.length ? concepts[n % concepts.length] : undefined)

/**
 * Practice: calm sea, clear sky, no wind, no reefs, no storm and no time limit: ten buoys, a question at each (on the answer
 * gates). Nothing in it can fail the run; the hull is never in danger.
 */
export function practiceMission(topic: string, seed: number): MissionDef {
  const objectives: ObjectiveDef[] = []
  const wobble = (i: number) => Math.round(Math.sin((i + 1) * 1.7 + (seed % 7)) * 45)
  for (let i = 0; i < practiceRound; i++) {
    objectives.push({ type: 'reach', kind: 'buoy', at: { fwd: 120 * (i + 1), right: wobble(i) }, radius: 30 })
    objectives.push({ type: 'gate-quiz', pool: topic })
  }
  return {
    id: practiceId(topic, seed),
    number: practiceNumber,
    variant: { kind: 'practice', topic, seed },
    par: 900,
    bonus: { kind: 'quiz-first-try', min: 7 },
    encounters: false,
    calm: true,
    objectives,
    script: [],
    goals: 3,
  }
}

// ── Expert Mode ──

export const expertId = (base: string) => `ahli-${base}`
export const expertOf = (id: string) => (id.startsWith('ahli-') ? id.slice(5) : null)

/** A campaign mission on the hard level: the same mission, the questions of level 3 first, the answer timer on, no goal arrow. */
export function expertMission(base: MissionDef): MissionDef {
  return { ...base, id: expertId(base.id), variant: { kind: 'expert', base: base.id } }
}

/** What an id names: one of the sixteen, the daily voyage, a remix, a practice round or an expert run. */
export function resolveMission(id: string): MissionDef | undefined {
  const plain = missionById(id)
  if (plain) return plain
  const day = dailySeedOf(id)
  if (day !== null) return dailyMission(day)
  const remix = remixById(id)
  if (remix) return remix
  const practice = practiceOf(id)
  if (practice) return practiceMission(practice.topic, practice.seed)
  const expert = expertOf(id)
  const base = expert ? missionById(expert) : undefined
  return base ? expertMission(base) : undefined
}

/** The campaign mission a result belongs to (its own id when it is one of the sixteen), or null for the daily voyage and practice. */
export function baseIdOf(def: MissionDef): string | null {
  const v = def.variant
  return !v ? def.id : v.kind === 'remix' || v.kind === 'expert' ? v.base : null
}

// ── Badges ──

export interface Collected {
  id: 'penjelajah-soal' | 'ahli-hitung' | 'tujuh-hari'
  n: number
  of: number
  have: boolean
}

export const badgeGoals = { questions: 100, generated: 20, days: 7 } as const

/** Different questions answered (the ones of the bank and the fixed ones; a generated question or a field reading never counts twice). */
export const distinctAnswered = (edu: Record<string, unknown>) => Object.keys(edu).filter((id) => !id.startsWith('gen-') && !id.startsWith('lapangan-')).length

export function collection(p: Pick<Progress, 'edu' | 'after'>): Collected[] {
  const row = (id: Collected['id'], n: number, of: number): Collected => ({ id, n: Math.min(n, of), of, have: n >= of })
  return [
    row('penjelajah-soal', distinctAnswered(p.edu), badgeGoals.questions),
    row('ahli-hitung', p.after.genRight, badgeGoals.generated),
    row('tujuh-hari', daysSailed(p.after), badgeGoals.days),
  ]
}

export interface ExpertBadge {
  chapter: string
  /** Missions of the chapter finished in Expert Mode, and how many there are. */
  n: number
  of: number
  have: boolean
}

/** "Nakhoda Ahli" of each chapter: every mission of it finished on the expert level. */
export function expertBadges(p: Pick<Progress, 'after'>): ExpertBadge[] {
  return chapters.map((c) => {
    const n = c.missions.filter((id) => (p.after.expert[id]?.stars ?? 0) >= 1).length
    return { chapter: c.id, n, of: c.missions.length, have: n === c.missions.length }
  })
}

/** The blue stars: those earned in remixes (0..3 for each mission). */
export const remixStars = (p: Pick<Progress, 'after'>) => Object.values(p.after.remix).reduce((n, r) => n + r.stars, 0)
