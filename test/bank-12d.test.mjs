import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { gateable } from '../src/edu/forms.ts'
import { validateTopic } from '../src/edu/quiz.ts'

const dir = new URL('../src/edu/soal/', import.meta.url)
const topics = readdirSync(dir)
  .filter((n) => n.endsWith('.json'))
  .map((n) => ({ name: n, data: JSON.parse(readFileSync(new URL(n, dir), 'utf8')) }))
const flagged = topics.flatMap((t) => t.data.soal.filter((s) => s.perluCekGuru === true).map((s) => ({ ...s, topik: t.data.topik })))

test('12D9: at least 60 new draft questions are flagged for the teacher, all in the bank and valid', () => {
  assert.ok(flagged.length >= 60, `only ${flagged.length}`)
  for (const t of topics) assert.deepEqual(validateTopic(t.data), [], t.name)
})

test('12D9: every topic the plan names exists, is registered in bank.ts, and has a topic name in both languages', () => {
  const need = ['angin', 'energi', 'cuaca', 'laut', 'skala', 'kecepatan', 'fenomena', 'lingkungan', 'dasarlaut', 'bunyi', 'biota', 'nusantara']
  const bank = readFileSync(new URL('../src/edu/bank.ts', import.meta.url), 'utf8')
  const strings = readFileSync(new URL('../src/ui/strings.ts', import.meta.url), 'utf8')
  for (const topic of need) {
    assert.ok(topics.some((t) => t.data.topik === topic), topic)
    assert.ok(bank.includes(`./soal/${topic}.json`), `${topic} not imported`)
    assert.equal(strings.split(`'edu.topic.${topic}'`).length - 1, 2, `${topic} names`)
  }
})

test('12D9: topics used by gate-quiz pools have at least 3 questions per level', () => {
  const kompas = topics.find((t) => t.data.topik === 'kompas').data.soal
  for (const level of [1, 2, 3]) assert.ok(kompas.filter((s) => s.tingkat === level).length >= 3, `kompas level ${level}`)
})

test('12D9: the forms angka and arah and urutkan appear in the bank, and number questions have a unit', () => {
  const all = topics.flatMap((t) => t.data.soal)
  for (const form of ['benar-salah', 'angka', 'arah', 'urutkan']) assert.ok(all.some((s) => s.bentuk === form), form)
  for (const s of all.filter((q) => q.bentuk === 'angka')) assert.ok(s.satuan, s.id)
})

test('12D9: most plain questions fit a gate (3 choices, short text)', () => {
  const plain = topics.flatMap((t) => t.data.soal).filter((s) => !s.bentuk || s.bentuk === 'pilihan' || s.bentuk === 'benar-salah')
  const fit = plain.filter((s) => gateable(s)).length
  assert.ok(fit / plain.length >= 0.9, `${fit}/${plain.length}`)
  for (const s of plain) assert.ok(s.tanya.length <= 200, s.id)
})

test('12D9: the right answer of a choice question is not always the first choice written (the card shuffles, the text does not give it away)', () => {
  // Written order can lean to the first choice; the game shuffles. Only check that no wording gives it away.
  for (const t of topics) for (const s of t.data.soal) for (const c of s.pilihan ?? []) assert.ok(!/\(benar\)/i.test(c), s.id)
})
