// The question bank: one JSON file per topic, bundled into the game.
import bintang from './soal/bintang.json'
import keselamatan from './soal/keselamatan.json'
import kompas from './soal/kompas.json'
import paus from './soal/paus.json'
import petir from './soal/petir.json'
import pulang from './soal/pulang.json'
import type { Soal, Topik } from './quiz.ts'

export const topics = [kompas, petir, paus, pulang, keselamatan, bintang] as Topik[]

export const allQuestions: Soal[] = topics.flatMap((topic) => topic.soal)

export function topicOf(id: string) {
  return topics.find((topic) => topic.soal.some((s) => s.id === id))
}
