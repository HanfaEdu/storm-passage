import assert from 'node:assert/strict'
import test from 'node:test'
import { formatReport, mostMissed, topicStats } from '../src/edu/teacher.ts'
import { emptyProgress, recordCombo, recordResult, sanitizeProgress } from '../src/game/progress.ts'

const topics = [
  { topik: 'a', mapel: 'IPAS', kelas: 6, soal: [{ id: 'a-1', tanya: 'Q1' }, { id: 'a-2', tanya: 'Q2' }, { id: 'a-3', tanya: 'Q3' }] },
  { topik: 'b', mapel: 'IPAS', kelas: 6, soal: [{ id: 'b-1', tanya: 'Q4' }] },
]
const edu = { 'a-1': { tries: 1, firstTry: true }, 'a-2': { tries: 4, firstTry: false }, 'b-1': { tries: 2, firstTry: false }, 'zz-9': { tries: 9, firstTry: false } }

test('topic stats count answered, first-try right and total per topic', () => {
  assert.deepEqual(topicStats(topics, edu), [
    { topik: 'a', answered: 2, firstTry: 1, total: 3 },
    { topik: 'b', answered: 1, firstTry: 0, total: 1 },
  ])
  assert.deepEqual(topicStats(topics, {}).map((s) => s.answered), [0, 0])
})

test('most missed: most answers first, unknown ids ignored, limit applied', () => {
  assert.deepEqual(mostMissed(topics, edu).map((m) => m.id), ['a-2', 'b-1'])
  assert.deepEqual(mostMissed(topics, edu, 1).map((m) => m.id), ['a-2'])
  assert.deepEqual(mostMissed(topics, {}), [])
  assert.deepEqual(mostMissed(topics, edu, 0), [])
})

test('report text has the combo, the score and the missed questions', () => {
  const text = formatReport({ game: 'G', date: '2026-01-02', score: 'Skor 1200', combo: 'Kombo tertinggi ×4', topics: [{ name: 'A', line: '1/2' }], missedTitle: 'Ulangi:', missed: ['a-2'] })
  assert.equal(text, 'G\n2026-01-02\nSkor 1200\nKombo tertinggi ×4\n\nA: 1/2\n\nUlangi:\n- a-2')
  assert.ok(!formatReport({ game: 'G', date: 'd', score: 's', combo: 'c', topics: [], missedTitle: 'M', missed: [] }).includes('M'))
})

test('best combo is kept, only grows, survives results, and a bad file cannot break it', () => {
  let p = emptyProgress()
  assert.equal(p.bestCombo, 0)
  p = recordCombo(p, 3)
  p = recordCombo(p, 2)
  assert.equal(p.bestCombo, 3)
  p = recordResult(p, 'm', 1, 3, 100)
  assert.equal(p.bestCombo, 3)
  assert.equal(sanitizeProgress({ bestCombo: 'x' }).bestCombo, 0)
  assert.equal(sanitizeProgress({ bestCombo: -4 }).bestCombo, 0)
  assert.equal(sanitizeProgress({ bestCombo: 4.9 }).bestCombo, 4)
  assert.equal(sanitizeProgress(JSON.parse(JSON.stringify(p))).bestCombo, 3)
})
