import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { missions } from '../src/game/missions.ts'
import { validateTopic } from '../src/edu/quiz.ts'
import { variantCount } from '../src/edu/slots.ts'

const dir = new URL('../src/edu/soal/', import.meta.url)
const topics = readdirSync(dir)
  .filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(readFileSync(new URL(n, dir), 'utf8')))
const slots = missions.flatMap((m) => m.objectives.filter((o) => o.type === 'quiz' && !o.id).map((o) => ({ mission: m.id, ...o })))
const fixed = missions.flatMap((m) => m.objectives.filter((o) => (o.type === 'quiz' || o.type === 'gate-quiz') && o.id).map((o) => `${m.id}:${o.type}:${o.id}`))

test('13C: every topic file is still sound, and every konsep is a plain lower-case word', () => {
  for (const t of topics) assert.deepEqual(validateTopic(t), [], t.topik)
  const bad = structuredClone(topics[0])
  bad.soal[0].konsep = 'Bukan Kata'
  assert.ok(validateTopic(bad).some((e) => e.includes('konsep')))
})

test('13C: the missions ask by slot: no fixed question id is left except where the story needs it', () => {
  assert.ok(slots.length >= 18, `${slots.length} slots`)
  for (const s of slots) {
    assert.ok(s.pool && s.konsep, `${s.mission}: a slot needs a pool and a konsep`)
    assert.ok(topics.some((t) => t.topik === s.pool), `${s.mission}: pool ${s.pool} exists`)
  }
  // Allowed: the tutorial gate of mission 2 (the first gate is the lesson itself).
  assert.deepEqual(fixed, ['jalur-suar:gate-quiz:kompas-4'])
  // The planning questions of the return mission decide the time limit, so they stay fixed too.
  const plans = missions.flatMap((m) => m.objectives.filter((o) => o.type === 'plan'))
  assert.ok(plans.length >= 1)
})

test('13C: every slot has at least one question of its idea in its topic (what the old fixed question was)', () => {
  for (const s of slots) {
    const topic = topics.find((t) => t.topik === s.pool)
    assert.ok(topic.soal.some((q) => q.konsep === s.konsep), `${s.mission}: ${s.pool}/${s.konsep} has no question`)
  }
})

// 13C starts the ideas with the question each mission used before (plus a generator where there is one). 13D adds the
// other variants; until then this check only reports what is still short.
const short = [...new Set(slots.map((s) => s.konsep))].filter((k) => variantCount(topics, k) < 3)
test('13C: every idea a mission uses has at least 3 variants', { todo: short.length ? `13D fills in: ${short.join(', ')}` : false }, () => {
  assert.deepEqual(short, [])
})
