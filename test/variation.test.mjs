import assert from 'node:assert/strict'
import test from 'node:test'
import { pick, pickSlot } from '../src/edu/adaptive.ts'
import { mulberry32 } from '../src/edu/generators.ts'

const q = (id, tingkat, bentuk) => ({ id, tingkat, bentuk, tanya: id, pilihan: ['a', 'b'], benar: 0, petunjuk: 'p', pembahasan: 'q', konsep: 'k' })
const pool = [q('k-1', 1), q('k-2', 2, 'benar-salah'), q('k-3', 3)]

test('13C pick: without a history it behaves as before', () => {
  const r = pick(pool, 2, { used: new Set(), random: () => 0 })
  assert.equal(r.soal.id, 'k-2')
  assert.equal(r.review, false)
})

test('13C pick: a question never asked comes before one that was', () => {
  const seen = { 'k-2': 4, 'k-3': 2 }
  const r = pick(pool, 2, { used: new Set(), seen, run: 5, random: () => 0 })
  assert.equal(r.soal.id, 'k-1', 'k-1 never came up, even if it is not the level')
  assert.equal(r.fresh, true)
})

test('13C pick: when all were seen, the one longest ago comes first', () => {
  const seen = { 'k-1': 4, 'k-2': 3, 'k-3': 1 }
  const r = pick(pool, 1, { used: new Set(), seen, run: 5, random: () => 0 })
  assert.equal(r.soal.id, 'k-3')
  assert.equal(r.fresh, false)
})

test('13C pick: a review question still comes first, once per mission', () => {
  const seen = {}
  const r = pick(pool, 2, { used: new Set(), review: ['k-3'], seen, run: 1 })
  assert.deepEqual([r.soal.id, r.review], ['k-3', true])
  const again = pick(pool, 2, { used: new Set(), review: ['k-3'], reviewGiven: true, seen, run: 1, random: () => 0 })
  assert.equal(again.review, false)
})

test('13C pick: among equals, a form unlike the last one is preferred', () => {
  const r = pick(pool, 2, { used: new Set(), seen: {}, run: 1, lastForm: 'pilihan', random: () => 0 })
  assert.equal(r.soal.id, 'k-2', 'the only true/false variant differs from the last choice question')
  const same = pick(pool, 2, { used: new Set(), seen: {}, run: 1, lastForm: 'benar-salah', random: () => 0 })
  assert.notEqual(same.soal.id, 'k-2')
})

test('13C pickSlot: a generator is one more candidate and is always fresh', () => {
  const one = [q('k-1', 1)]
  const first = pickSlot(one, 1, { used: new Set(), seen: { 'k-1': 3 }, run: 4, gen: 'gen-x', random: () => 0 })
  assert.deepEqual([first.gen, first.fresh], ['gen-x', true], 'the generator was never used, the question was')
  const later = pickSlot(one, 1, { used: new Set(), seen: { 'k-1': 3, 'gen-x': 4 }, run: 5, gen: 'gen-x', random: () => 0 })
  assert.equal(later.soal.id, 'k-1', 'the question was seen longer ago than the generator')
  assert.equal(pickSlot([], 1, { used: new Set() }), undefined)
  assert.equal(pickSlot([], 1, { used: new Set(), gen: 'gen-x' }).gen, 'gen-x')
})

test('13C: repeating a mission three times never shows the same question twice (3 variants or more)', () => {
  for (const variants of [3, 4, 6]) {
    const items = Array.from({ length: variants }, (_, i) => q(`k-${i}`, (1 + (i % 3))))
    for (let trial = 0; trial < 50; trial++) {
      const random = mulberry32(trial + 1)
      const seen = {}
      const shown = []
      for (let run = 1; run <= 3; run++) {
        const level = 1 + Math.floor(random() * 3)
        const r = pick(items, level, { used: new Set(), seen, run, random })
        shown.push(r.soal.id)
        seen[r.soal.id] = run
      }
      assert.equal(new Set(shown).size, 3, `${variants} variants, trial ${trial}: ${shown}`)
    }
  }
})

test('13C: with two questions and a generator, three runs are still all different', () => {
  const items = [q('k-1', 1), q('k-2', 2)]
  for (let trial = 0; trial < 50; trial++) {
    const random = mulberry32(trial + 100)
    const seen = {}
    const shown = []
    for (let run = 1; run <= 3; run++) {
      const r = pickSlot(items, 1 + Math.floor(random() * 3), { used: new Set(), seen, run, gen: 'gen-x', random })
      const key = r.gen ?? r.soal.id
      shown.push(key)
      seen[key] = run
    }
    assert.equal(new Set(shown).size, 3, `trial ${trial}: ${shown}`)
  }
})

test('13C: questions already asked in this mission are never repeated, generator or not', () => {
  const r = pickSlot(pool, 2, { used: new Set(['k-1', 'k-2', 'k-3']), seen: {}, run: 1 })
  assert.equal(r, undefined)
})

// ── progress history, slots and mastery ──
import { emptyProgress, markSeen, migrateProgress, recordQuiz, sanitizeProgress, startRun } from '../src/game/progress.ts'
import { conceptsMastered, slotSource, variantCount } from '../src/edu/slots.ts'

test('13C progress: old progress gets an empty history and keeps everything else', () => {
  const old = { unlocked: 4, best: { 'lepas-tambat': { stars: 3, time: 90 } }, journal: ['x'], distance: 10, edu: { 'paus-1': { tries: 1, firstTry: true } }, coins: 12 }
  const p = sanitizeProgress(old)
  assert.deepEqual(p.seen, {})
  assert.equal(p.run, 0)
  assert.equal(p.unlocked, 4)
  assert.equal(p.coins, 12)
  assert.deepEqual(p.edu['paus-1'], { tries: 1, firstTry: true })
  const m = migrateProgress(p, [{ id: 'lepas-tambat', unlocks: 5 }])
  assert.deepEqual([m.run, m.seen], [0, {}], 'the campaign migration keeps the history fields')
})

test('13C progress: the history is cleaned of junk and kept small', () => {
  const p = sanitizeProgress({ run: 5.9, seen: { 'paus-1': 3, bad: 'x', neg: -2, nan: NaN, future: 99 } })
  assert.equal(p.run, 99, 'the run counter is never behind the history')
  assert.deepEqual(p.seen, { 'paus-1': 3, future: 99 })
  const big = {}
  for (let i = 0; i < 900; i++) big[`k-${i}`] = i
  const q = sanitizeProgress({ run: 900, seen: big })
  assert.ok(Object.keys(q.seen).length <= 600)
  assert.equal(q.seen['k-899'], 899, 'the newest entries are the ones kept')
  assert.equal(sanitizeProgress('nonsense').run, 0)
  assert.equal(sanitizeProgress({ run: -3 }).run, 0)
})

test('13C progress: startRun counts up and markSeen writes the current run', () => {
  let p = emptyProgress()
  p = startRun(p)
  p = markSeen(p, 'paus-1')
  assert.deepEqual([p.run, p.seen['paus-1']], [1, 1])
  p = startRun(startRun(p))
  p = markSeen(p, 'paus-2')
  assert.deepEqual([p.run, p.seen['paus-2'], p.seen['paus-1']], [3, 3, 1])
  const again = markSeen(p, 'paus-1')
  assert.equal(again.seen['paus-1'], 3)
  assert.equal(p.seen['paus-1'], 1, 'the old object is not changed')
})

test('13C progress: a generated question is kept in only a few entries per generator', () => {
  let p = emptyProgress()
  for (let i = 1; i <= 8; i++) p = recordQuiz(p, `gen-sonar-${i}`, 1, true)
  p = recordQuiz(p, 'gen-petir-jarak-1', 1, true)
  p = recordQuiz(p, 'paus-1', 2, false)
  const keys = Object.keys(p.edu)
  assert.equal(keys.filter((k) => k.startsWith('gen-sonar-')).length, 4)
  assert.ok(keys.includes('gen-sonar-8') && !keys.includes('gen-sonar-1'))
  assert.ok(keys.includes('gen-petir-jarak-1') && keys.includes('paus-1'))
})

const topics = [
  { topik: 'paus', soal: [{ id: 'paus-1', konsep: 'paus-bernapas', tingkat: 1 }, { id: 'paus-2', konsep: 'paus-bernapas', tingkat: 2 }, { id: 'paus-3', konsep: 'paus-semburan', tingkat: 2 }] },
  { topik: 'bunyi', soal: [{ id: 'bunyi-1', konsep: 'sonar-kedalaman', tingkat: 1 }, { id: 'bunyi-2', tingkat: 1 }] },
]

test('13C slots: the variants of an idea come from the topic, plus its generator', () => {
  const a = slotSource(topics, 'paus', 'paus-bernapas')
  assert.deepEqual(a.soal.map((s) => s.id), ['paus-1', 'paus-2'])
  assert.equal(a.gen, undefined)
  const b = slotSource(topics, 'bunyi', 'sonar-kedalaman')
  assert.deepEqual(b.soal.map((s) => s.id), ['bunyi-1'])
  assert.equal(b.gen, 'gen-sonar')
  assert.deepEqual(slotSource(topics, 'tidak-ada', 'x'), { soal: [] })
  assert.equal(variantCount(topics, 'paus-bernapas'), 2)
  assert.equal(variantCount(topics, 'sonar-kedalaman'), 4, 'a generator counts as at least three')
  assert.equal(variantCount(topics, 'tidak-ada'), 0)
})

test('13C mastery: an idea counts once two different variants were right on the first try', () => {
  const edu = {
    'paus-1': { tries: 1, firstTry: true },
    'paus-2': { tries: 3, firstTry: false },
    'paus-3': { tries: 1, firstTry: true },
    'gen-sonar-4': { tries: 1, firstTry: true },
  }
  let m = conceptsMastered(edu, topics)
  assert.equal(m.mastered, 0)
  assert.ok(m.total >= 3)
  m = conceptsMastered({ ...edu, 'paus-2': { tries: 1, firstTry: true }, 'gen-sonar-9': { tries: 1, firstTry: true } }, topics)
  assert.equal(m.mastered, 2, 'paus-bernapas with two bank questions and sonar-kedalaman with two generated ones')
  const total = m.total
  assert.equal(conceptsMastered({}, topics).total, total)
})

import { recordResult } from '../src/game/progress.ts'
test('13C progress: finishing a mission keeps the history (and every other field)', () => {
  let p = startRun(startRun(emptyProgress()))
  p = markSeen(p, 'paus-1')
  const after = recordResult(p, 'lepas-tambat', 1, 3, 80)
  assert.deepEqual(after.seen, { 'paus-1': 2 })
  assert.equal(after.run, 2)
  assert.deepEqual(Object.keys(after).sort(), Object.keys(p).sort(), 'recordResult returns every field of Progress')
})
