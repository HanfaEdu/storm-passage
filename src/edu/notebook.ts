// The Explorer's Notebook (12D10): observe → predict → test → conclude. Pure logic: the game records what it sees,
// the student guesses before it happens, the game compares the guess with the real motion and the student picks
// the conclusion the data supports. No DOM and no storage here; `Progress.notebook` keeps the entries.
import { bearingOfDirection, isArah, nearestDirection, type Arah } from './forms.ts'

/** The phenomena that move, so a student can predict where they go. */
export type CycleKind = 'waterspout' | 'ship'
export const cycleKinds: readonly CycleKind[] = ['waterspout', 'ship']

/** One reading: seconds since the warning, where the phenomenon was, and how far from the boat. */
export interface Sample {
  t: number
  x: number
  z: number
  d: number
}

export interface Entry {
  /** `<mission id>:<kind>`: one entry per phenomenon per mission, replaced when the mission is played again. */
  id: string
  mission: string
  kind: CycleKind
  samples: Sample[]
  /** Where the wind blew from (bearing, radians) and how hard, m/s; null when not noted. */
  windFrom: number | null
  windSpeed: number | null
  /** The student's guess of where it would go, before it happened. */
  prediction: Arah | null
  /** Where it really went (nearest of the eight points), once there is enough data. */
  actual: Arah | null
  result: 'benar' | 'salah' | null
  /** The conclusion the student chose, and whether it was right on the first try. */
  conclusion: string | null
  supported: boolean | null
  /** How many times this was observed (the mission was played this many times). */
  runs: number
}

export const maxEntries = 200
export const maxSamples = 12
/** A guess is right when it is within this angle of the real motion (half a compass step). */
export const predictionTolerance = Math.PI / 8
/** Less movement than this (metres) is "not moving". */
export const minMotion = 5

const TAU = Math.PI * 2
const wrap = (a: number) => (((a + Math.PI) % TAU) + TAU) % TAU - Math.PI

export function newEntry(mission: string, kind: CycleKind): Entry {
  return { id: `${mission}:${kind}`, mission, kind, samples: [], windFrom: null, windSpeed: null, prediction: null, actual: null, result: null, conclusion: null, supported: null, runs: 1 }
}

/** At most `max` samples, evenly picked, always keeping the first and the last. */
export function thin(samples: readonly Sample[], max = maxSamples): Sample[] {
  if (samples.length <= max || max < 2) return samples.length <= max ? [...samples] : samples.slice(0, Math.max(0, max))
  const out: Sample[] = []
  for (let i = 0; i < max; i++) out.push(samples[Math.round((i * (samples.length - 1)) / (max - 1))])
  return out
}

/** The bearing the phenomenon moved along (heading convention, 0 = north), or null without enough movement. */
export function motionBearing(samples: readonly Sample[]): number | null {
  if (samples.length < 2) return null
  const a = samples[0]
  const b = samples[samples.length - 1]
  const dx = b.x - a.x
  const dz = b.z - a.z
  if (Math.hypot(dx, dz) < minMotion) return null
  return Math.atan2(dx, -dz)
}

/** Average speed over the readings, m/s, or null without two readings apart in time. */
export function averageSpeed(samples: readonly Sample[]): number | null {
  if (samples.length < 2) return null
  const a = samples[0]
  const b = samples[samples.length - 1]
  const dt = b.t - a.t
  return dt > 0 ? Math.hypot(b.x - a.x, b.z - a.z) / dt : null
}

/** Whether a guess matches the real motion. */
export function judgePrediction(prediction: Arah, actual: number): boolean {
  return Math.abs(wrap(bearingOfDirection(prediction) - actual)) <= predictionTolerance + 1e-9
}

/** Test the guess against the readings. Returns a new entry; without enough movement nothing is decided. */
export function judge(entry: Entry): Entry {
  const bearing = motionBearing(entry.samples)
  if (bearing === null) return { ...entry, actual: null, result: null }
  const actual = nearestDirection(bearing)
  return { ...entry, actual, result: entry.prediction ? (judgePrediction(entry.prediction, bearing) ? 'benar' : 'salah') : null }
}

export const predict = (entry: Entry, direction: Arah): Entry => ({ ...entry, prediction: direction })

export const conclude = (entry: Entry, text: string, supported: boolean): Entry => ({ ...entry, conclusion: text.slice(0, 240), supported })

/** Add or replace an entry (same id: the newer run wins and counts one more), keeping at most `maxEntries` (oldest dropped). */
export function record(book: readonly Entry[], entry: Entry): Entry[] {
  const old = book.find((e) => e.id === entry.id)
  const next = { ...entry, samples: thin(entry.samples), runs: (old?.runs ?? 0) + 1 }
  const rest = book.filter((e) => e.id !== entry.id)
  return [...rest, next].slice(-maxEntries)
}

/** Replace an entry of the same id without counting another run (the conclusion arrives after the test). Adds it when missing. */
export function amend(book: readonly Entry[], entry: Entry): Entry[] {
  const old = book.find((e) => e.id === entry.id)
  if (!old) return record(book, entry)
  return book.map((e) => (e.id === entry.id ? { ...entry, samples: thin(entry.samples), runs: old.runs } : e))
}

/** Entries with usable data (two or more readings). */
export const observed = (book: readonly Entry[]) => book.filter((e) => e.samples.length >= 2)

export interface Badge {
  id: 'pengamat' | 'peramal' | 'peneliti' | 'ahli-laut'
  earned: boolean
  /** Progress towards it, e.g. 3 of 5. */
  have: number
  need: number
}

/** Thresholds: five observations, three right guesses, three experiments, all eight nature cards. */
export const badgeNeeds = { pengamat: 5, peramal: 3, peneliti: 3, 'ahli-laut': 8 } as const

export function badges(book: readonly Entry[], extra: { experiments: number; natureCards: number }): Badge[] {
  const seen = book.reduce((sum, e) => sum + (e.samples.length >= 2 ? e.runs : 0), 0)
  const right = book.reduce((sum, e) => sum + (e.result === 'benar' ? e.runs : 0), 0)
  const make = (id: Badge['id'], have: number): Badge => ({ id, have: Math.min(have, badgeNeeds[id]), need: badgeNeeds[id], earned: have >= badgeNeeds[id] })
  return [make('pengamat', seen), make('peramal', right), make('peneliti', extra.experiments), make('ahli-laut', extra.natureCards)]
}

/** Read a stored notebook; anything odd is dropped, never thrown. */
export function sanitizeNotebook(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) return []
  const out: Entry[] = []
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  for (const item of raw) {
    const o = item as Record<string, unknown> | null
    if (!o || typeof o.id !== 'string' || typeof o.mission !== 'string') continue
    if (o.kind !== 'waterspout' && o.kind !== 'ship') continue
    const samples: Sample[] = []
    if (Array.isArray(o.samples))
      for (const s of o.samples as Record<string, unknown>[]) {
        const t = num(s?.t)
        const x = num(s?.x)
        const z = num(s?.z)
        const d = num(s?.d)
        if (t !== null && x !== null && z !== null && d !== null) samples.push({ t, x, z, d })
        if (samples.length >= maxSamples) break
      }
    out.push({
      id: o.id.slice(0, 60),
      mission: o.mission.slice(0, 40),
      kind: o.kind,
      samples,
      windFrom: num(o.windFrom),
      windSpeed: num(o.windSpeed),
      prediction: isArah(o.prediction) ? o.prediction : null,
      actual: isArah(o.actual) ? o.actual : null,
      result: o.result === 'benar' || o.result === 'salah' ? o.result : null,
      conclusion: typeof o.conclusion === 'string' ? o.conclusion.slice(0, 240) : null,
      supported: typeof o.supported === 'boolean' ? o.supported : null,
      runs: Math.min(999, Math.max(1, Math.floor(num(o.runs) ?? 1))),
    })
  }
  return out.slice(-maxEntries)
}
