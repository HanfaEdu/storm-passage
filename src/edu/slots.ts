// Question slots (13C): a mission asks for "an idea", and the history picks which variant. Pure logic.
import { generatorByKonsep, generators } from './generators.ts'
import type { Soal, Topik } from './quiz.ts'

/** What a generator counts for when checking that an idea has enough variants: it never runs out. */
export const generatorVariants = 3

export interface SlotSource {
  /** Bank questions of the idea in the topic. */
  soal: Soal[]
  /** The generator of the idea, if it has one. */
  gen?: string
}

export function slotSource(topics: readonly Pick<Topik, 'topik' | 'soal'>[], pool: string, konsep: string): SlotSource {
  const topic = topics.find((x) => x.topik === pool)
  const out: SlotSource = { soal: topic ? topic.soal.filter((s) => s.konsep === konsep) : [] }
  const gen = generatorByKonsep(konsep)
  if (gen && topic) out.gen = gen.id
  return out
}

/** How many variants an idea has in all topics: bank questions, and a generator counts as three. */
export function variantCount(topics: readonly Pick<Topik, 'soal'>[], konsep: string): number {
  const bank = topics.reduce((n, t) => n + t.soal.filter((s) => s.konsep === konsep).length, 0)
  return bank + (generatorByKonsep(konsep) ? generatorVariants : 0)
}

/** Every idea there is: those named in the bank and those with a generator. */
export function allConcepts(topics: readonly Pick<Topik, 'soal'>[]): string[] {
  const set = new Set<string>(generators.map((g) => g.konsep))
  for (const t of topics) for (const s of t.soal) if (s.konsep) set.add(s.konsep)
  return [...set].sort()
}

type Edu = Record<string, { tries: number; firstTry: boolean }>

/** An idea is mastered when two different variants were right on the first try. */
export function conceptsMastered(edu: Edu, topics: readonly Pick<Topik, 'soal'>[]): { mastered: number; total: number } {
  const concepts = allConcepts(topics)
  let mastered = 0
  for (const konsep of concepts) {
    let right = 0
    for (const t of topics) for (const s of t.soal) if (s.konsep === konsep && edu[s.id]?.firstTry === true) right++
    const gen = generatorByKonsep(konsep)
    if (gen) {
      const prefix = gen.id + '-'
      for (const [id, e] of Object.entries(edu)) if (id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)) && e.firstTry) right++
    }
    if (right >= 2) mastered++
  }
  return { mastered, total: concepts.length }
}
