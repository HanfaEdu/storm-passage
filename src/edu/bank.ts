// The question bank: one JSON file per topic, bundled into the game.
import angin from './soal/angin.json'
import bintang from './soal/bintang.json'
import biotaSoal from './soal/biota.json'
import bunyi from './soal/bunyi.json'
import cuaca from './soal/cuaca.json'
import dasarlaut from './soal/dasarlaut.json'
import energi from './soal/energi.json'
import fenomena from './soal/fenomena.json'
import kecepatan from './soal/kecepatan.json'
import keselamatan from './soal/keselamatan.json'
import kompas from './soal/kompas.json'
import laut from './soal/laut.json'
import lingkungan from './soal/lingkungan.json'
import nusantara from './soal/nusantara.json'
import paus from './soal/paus.json'
import petir from './soal/petir.json'
import pulang from './soal/pulang.json'
import skala from './soal/skala.json'
import type { Soal, Topik } from './quiz.ts'

export const topics = [
  kompas, petir, paus, pulang, keselamatan, bintang,
  angin, energi, cuaca, laut, skala, kecepatan, fenomena, lingkungan, dasarlaut, bunyi, biotaSoal, nusantara,
] as Topik[]

export const allQuestions: Soal[] = topics.flatMap((topic) => topic.soal)

export function topicOf(id: string) {
  return topics.find((topic) => topic.soal.some((s) => s.id === id))
}
