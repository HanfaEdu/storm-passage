// What the player did after the campaign (13E): the daily voyage, remixes, topic practice, expert runs and the counters of the
// collection badges. Pure: no DOM. It lives inside `Progress.after`; an old save without it reads as empty.

export interface DayRecord {
  stars: number
  time: number
  score: number
}

export interface RemixRecord extends DayRecord {
  /** How many remixes of this mission were finished. */
  runs: number
}

export interface PracticeRecord {
  /** Best number of questions right on the first try in a round of `total`. */
  best: number
  /** The latest round. */
  last: number
  total: number
  rounds: number
}

export interface AfterState {
  /** The Daily Voyage, by date seed (YYYYMMDD): the best run of that day. The newest `maxDays` are kept. */
  daily: Record<string, DayRecord>
  /** Remix stars (the blue ones), by the id of the mission that was remixed. Kept apart from `Progress.best`. */
  remix: Record<string, RemixRecord>
  /** Expert Mode, by mission id: the best result on the hard level. */
  expert: Record<string, { stars: number; time: number }>
  /** Topic Practice, by topic. */
  practice: Record<string, PracticeRecord>
  /** Generated questions answered right on the first try (for the badge "Ahli Hitung"). */
  genRight: number
}

export const maxDays = 90
export const maxPractice = 40
export const practiceRound = 10

export const emptyAfter = (): AfterState => ({ daily: {}, remix: {}, expert: {}, practice: {}, genRight: 0 })

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null

/** A date seed is eight digits: 20261221. */
export const isDateSeed = (key: string) => /^\d{8}$/.test(key)

function day(raw: unknown): DayRecord | null {
  const v = raw as Record<string, unknown> | null
  if (!v || typeof v !== 'object') return null
  const stars = num(v.stars, 0, 3)
  const time = num(v.time, 0, 1e6)
  if (stars === null || time === null) return null
  return { stars: Math.floor(stars), time, score: Math.round(num(v.score, 0, 1e7) ?? 0) }
}

/** Whatever was stored, as a safe AfterState: wrong shapes and out-of-range numbers are dropped, never thrown. */
export function sanitizeAfter(raw: unknown): AfterState {
  const out = emptyAfter()
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  if (o.daily && typeof o.daily === 'object') {
    const keys = Object.keys(o.daily as object).filter(isDateSeed).sort()
    for (const key of keys.slice(-maxDays)) {
      const r = day((o.daily as Record<string, unknown>)[key])
      if (r) out.daily[key] = r
    }
  }
  if (o.remix && typeof o.remix === 'object') {
    for (const [id, value] of Object.entries(o.remix as Record<string, unknown>).slice(0, 40)) {
      const r = day(value)
      const runs = num((value as Record<string, unknown> | null)?.runs, 1, 9999)
      if (r) out.remix[id.slice(0, 40)] = { ...r, runs: Math.floor(runs ?? 1) }
    }
  }
  if (o.expert && typeof o.expert === 'object') {
    for (const [id, value] of Object.entries(o.expert as Record<string, unknown>).slice(0, 40)) {
      const r = day(value)
      if (r) out.expert[id.slice(0, 40)] = { stars: r.stars, time: r.time }
    }
  }
  if (o.practice && typeof o.practice === 'object') {
    for (const [topic, value] of Object.entries(o.practice as Record<string, unknown>).slice(0, maxPractice)) {
      const v = value as Record<string, unknown> | null
      const total = num(v?.total, 1, 99)
      const best = num(v?.best, 0, 99)
      const last = num(v?.last, 0, 99)
      const rounds = num(v?.rounds, 1, 9999)
      if (total === null || best === null || last === null) continue
      out.practice[topic.slice(0, 30)] = { best: Math.min(Math.floor(best), Math.floor(total)), last: Math.min(Math.floor(last), Math.floor(total)), total: Math.floor(total), rounds: Math.floor(rounds ?? 1) }
    }
  }
  out.genRight = Math.floor(num(o.genRight, 0, 99999) ?? 0)
  return out
}

/** The better of two runs: more stars, then more score, then less time. */
const better = (a: DayRecord, b: DayRecord) => a.stars !== b.stars ? a.stars > b.stars : a.score !== b.score ? a.score > b.score : a.time < b.time

export function recordDaily(a: AfterState, seed: string, run: DayRecord): AfterState {
  if (!isDateSeed(seed)) return a
  const old = a.daily[seed]
  const daily = { ...a.daily, [seed]: old && !better(run, old) ? old : run }
  const keys = Object.keys(daily).sort()
  for (const k of keys.slice(0, Math.max(0, keys.length - maxDays))) delete daily[k]
  return { ...a, daily }
}

export function recordRemix(a: AfterState, base: string, run: DayRecord): AfterState {
  const old = a.remix[base]
  const keep = old && !better(run, old) ? old : run
  return { ...a, remix: { ...a.remix, [base]: { ...keep, runs: (old?.runs ?? 0) + 1 } } }
}

export function recordExpert(a: AfterState, base: string, run: { stars: number; time: number }): AfterState {
  const old = a.expert[base]
  const keep = old && !(run.stars > old.stars || (run.stars === old.stars && run.time < old.time)) ? old : run
  return { ...a, expert: { ...a.expert, [base]: { stars: keep.stars, time: keep.time } } }
}

/** A finished practice round: `right` first-try answers out of `total`. */
export function recordPractice(a: AfterState, topic: string, right: number, total: number): AfterState {
  if (total < 1) return a
  const r = Math.min(Math.max(0, Math.floor(right)), Math.floor(total))
  const old = a.practice[topic]
  const entry: PracticeRecord = { best: Math.max(old?.best ?? 0, r), last: r, total: Math.floor(total), rounds: (old?.rounds ?? 0) + 1 }
  const practice = { ...a.practice, [topic]: entry }
  const topics = Object.keys(practice)
  for (const k of topics.slice(0, Math.max(0, topics.length - maxPractice))) delete practice[k]
  return { ...a, practice }
}

/** An answer to a generated question counted. */
export const addGenRight = (a: AfterState): AfterState => ({ ...a, genRight: Math.min(99999, a.genRight + 1) })

/** Days with a finished Daily Voyage. */
export const daysSailed = (a: AfterState) => Object.keys(a.daily).length
