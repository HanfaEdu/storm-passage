// Quiz engine. Pure logic: no DOM, no storage, no random source of its own, so
// Node can test it. The card (src/ui/quiz-card.ts) shows what it decides.

export interface Soal {
  id: string
  tanya: string
  pilihan: string[]
  /** Index of the right choice in `pilihan` as written in the bank. */
  benar: number
  petunjuk: string
  pembahasan: string
  /** 1 easy – 3 hard. */
  tingkat: 1 | 2 | 3
}

export interface Topik {
  topik: string
  mapel: string
  kelas: number
  soal: Soal[]
}

/** A question as shown: choices in this session's shuffled order. */
export interface Asked {
  id: string
  tanya: string
  choices: string[]
  /** Position of the right choice in `choices`. */
  correct: number
  petunjuk: string
  pembahasan: string
  tingkat: number
}

export type Verdict = 'benar' | 'salah'

export interface Answer {
  verdict: Verdict
  /** Which attempt this was (1 = first). */
  attempt: number
  /** True when the question is finished (answered right). */
  done: boolean
  /** Shown after a wrong answer; the player may try again. */
  petunjuk?: string
  /** Shown after the right answer. */
  pembahasan?: string
}

export interface Outcome {
  id: string
  attempts: number
  firstTry: boolean
}

export interface Summary {
  /** Questions finished in this session. */
  total: number
  /** Of those, right on the first answer. */
  firstTry: number
  /** Ids of the questions that were not right on the first answer. */
  wrong: string[]
}

/** Problems with one topic file; an empty list means it is sound. */
export function validateTopic(raw: unknown): string[] {
  const errors: string[] = []
  const o = raw as Partial<Topik> | null
  if (!o || typeof o !== 'object') return ['not an object']
  if (typeof o.topik !== 'string' || !o.topik) errors.push('topik missing')
  if (typeof o.mapel !== 'string' || !o.mapel) errors.push('mapel missing')
  if (typeof o.kelas !== 'number') errors.push('kelas missing')
  if (!Array.isArray(o.soal) || o.soal.length === 0) return [...errors, 'soal missing']
  const seen = new Set<string>()
  for (const s of o.soal as Partial<Soal>[]) {
    const where = String(s?.id ?? '?')
    if (typeof s?.id !== 'string' || !s.id) errors.push(`${where}: id missing`)
    else if (seen.has(s.id)) errors.push(`${where}: duplicate id`)
    else seen.add(s.id)
    if (typeof o.topik === 'string' && typeof s?.id === 'string' && !s.id.startsWith(o.topik + '-'))
      errors.push(`${where}: id should start with "${o.topik}-"`)
    if (!s?.tanya) errors.push(`${where}: tanya missing`)
    if (!Array.isArray(s?.pilihan) || s.pilihan.length < 2 || s.pilihan.some((p) => typeof p !== 'string' || !p))
      errors.push(`${where}: pilihan needs at least 2 non-empty strings`)
    else if (new Set(s.pilihan).size !== s.pilihan.length) errors.push(`${where}: duplicate choices`)
    if (!Number.isInteger(s?.benar) || !s.pilihan || s.benar! < 0 || s.benar! >= s.pilihan.length)
      errors.push(`${where}: benar is not a valid index`)
    if (!s?.petunjuk) errors.push(`${where}: petunjuk missing`)
    if (!s?.pembahasan) errors.push(`${where}: pembahasan missing`)
    if (s?.tingkat !== 1 && s?.tingkat !== 2 && s?.tingkat !== 3) errors.push(`${where}: tingkat must be 1, 2 or 3`)
  }
  return errors
}

/** Fisher–Yates; `random` returns [0, 1). Returns a new array. */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    const keep = out[i]
    out[i] = out[j]
    out[j] = keep
  }
  return out
}

export class QuizSession {
  private readonly bank: Map<string, Soal>
  private readonly random: () => number
  private readonly results = new Map<string, Outcome>()
  private current: { soal: Soal; order: number[]; attempts: number; done: boolean } | null = null

  constructor(soal: readonly Soal[], random: () => number = Math.random) {
    this.bank = new Map(soal.map((s) => [s.id, s]))
    this.random = random
  }

  /** Add or replace one question, e.g. one made on the spot from the player's own count. */
  add(soal: Soal) {
    this.bank.set(soal.id, soal)
  }

  has(id: string) {
    return this.bank.has(id)
  }

  /** Show a question: choices are shuffled, and the right one is tracked through the shuffle. */
  ask(id: string): Asked {
    const soal = this.bank.get(id)
    if (!soal) throw new Error(`unknown question: ${id}`)
    const order = shuffled(
      soal.pilihan.map((_, i) => i),
      this.random,
    )
    this.current = { soal, order, attempts: 0, done: false }
    return {
      id: soal.id,
      tanya: soal.tanya,
      choices: order.map((i) => soal.pilihan[i]),
      correct: order.indexOf(soal.benar),
      petunjuk: soal.petunjuk,
      pembahasan: soal.pembahasan,
      tingkat: soal.tingkat,
    }
  }

  /** `shown` is the position the player picked among the shuffled choices. */
  answer(shown: number): Answer {
    const cur = this.current
    if (!cur || cur.done) throw new Error('no open question')
    if (!Number.isInteger(shown) || shown < 0 || shown >= cur.order.length) throw new Error('choice out of range')
    cur.attempts++
    if (cur.order[shown] !== cur.soal.benar) return { verdict: 'salah', attempt: cur.attempts, done: false, petunjuk: cur.soal.petunjuk }
    cur.done = true
    const outcome: Outcome = { id: cur.soal.id, attempts: cur.attempts, firstTry: cur.attempts === 1 }
    this.results.set(cur.soal.id, outcome)
    return { verdict: 'benar', attempt: cur.attempts, done: true, pembahasan: cur.soal.pembahasan }
  }

  /** What the last finished question cost; null while it is still open. */
  get lastOutcome(): Outcome | null {
    return this.current?.done ? (this.results.get(this.current.soal.id) ?? null) : null
  }

  summary(): Summary {
    const all = [...this.results.values()]
    return {
      total: all.length,
      firstTry: all.filter((r) => r.firstTry).length,
      wrong: all.filter((r) => !r.firstTry).map((r) => r.id),
    }
  }

  /** One flag per finished question, in the order they were finished: true when right on the first try. */
  firstTryFlags(): boolean[] {
    return [...this.results.values()].map((r) => r.firstTry)
  }

  /** Forget this session's results (a new run of the mission). */
  reset() {
    this.results.clear()
    this.current = null
  }
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(d: Date) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/**
 * The text a student copies to send to the teacher. The caller passes pieces
 * already in the player's language; this only fixes the order and layout.
 */
export function formatResult(parts: { game: string; mission: string; score: string; date: string; repeat?: string }): string {
  return [`${parts.game} – ${parts.mission}`, parts.score, parts.date, ...(parts.repeat ? [parts.repeat] : [])].join('\n')
}
