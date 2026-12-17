// Teacher mode (?guru=1): what the student did, per topic, as plain numbers and text. Pure logic.
import type { Topik } from './quiz.ts'

/** What the progress file keeps per question (see `EduEntry`). */
export type EduRecord = Record<string, { tries: number; firstTry: boolean }>

export interface TopicStat {
  topik: string
  /** Questions of this topic the student has finished at least once. */
  answered: number
  /** Of those, right on the first answer in the latest run. */
  firstTry: number
  /** All questions in the bank for the topic. */
  total: number
}

export interface Missed {
  id: string
  tanya: string
  /** Answers given on it over all runs. */
  tries: number
}

export function topicStats(topics: readonly Topik[], edu: EduRecord): TopicStat[] {
  return topics.map((topic) => {
    const done = topic.soal.filter((s) => edu[s.id])
    return { topik: topic.topik, answered: done.length, firstTry: done.filter((s) => edu[s.id].firstTry).length, total: topic.soal.length }
  })
}

/**
 * The questions the student most often missed: those not right on the first try in the latest run, most answers
 * first, then by id so the list is stable. Questions that are not in the bank are ignored.
 */
export function mostMissed(topics: readonly Topik[], edu: EduRecord, limit = 5): Missed[] {
  const out: Missed[] = []
  for (const topic of topics)
    for (const s of topic.soal) {
      const e = edu[s.id]
      if (e && !e.firstTry) out.push({ id: s.id, tanya: s.tanya, tries: e.tries })
    }
  return out.sort((a, b) => b.tries - a.tries || a.id.localeCompare(b.id)).slice(0, Math.max(0, limit))
}

/** The text a student copies for the teacher. Pieces arrive already in the player's language. */
export function formatReport(parts: {
  game: string
  date: string
  score: string
  combo: string
  topics: { name: string; line: string }[]
  missedTitle: string
  missed: string[]
}): string {
  const lines = [`${parts.game}`, parts.date, parts.score, parts.combo, '']
  for (const topic of parts.topics) lines.push(`${topic.name}: ${topic.line}`)
  if (parts.missed.length) lines.push('', parts.missedTitle, ...parts.missed.map((m) => `- ${m}`))
  return lines.join('\n')
}
