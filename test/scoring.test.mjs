import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bonusMet,
  checkpointPenalty,
  evaluateGoals,
  longestStreak,
  scoreFor,
  starsFrom,
} from '../src/game/scoring.ts'
import { missions } from '../src/game/missions.ts'

const stats = (over = {}) => ({
  time: 100,
  hull: 100,
  firstTry: 0,
  combo: 0,
  engineUsed: false,
  assistUsed: false,
  collected: 0,
  ...over,
})

test('Each bonus kind is judged on its own', () => {
  assert.equal(bonusMet({ kind: 'hull', min: 70 }, stats({ hull: 70 })), true)
  assert.equal(bonusMet({ kind: 'hull', min: 70 }, stats({ hull: 69.9 })), false)
  assert.equal(bonusMet({ kind: 'quiz-first-try', min: 3 }, stats({ firstTry: 3 })), true)
  assert.equal(bonusMet({ kind: 'quiz-first-try', min: 3 }, stats({ firstTry: 2 })), false)
  assert.equal(bonusMet({ kind: 'no-engine' }, stats()), true)
  assert.equal(bonusMet({ kind: 'no-engine' }, stats({ engineUsed: true })), false)
  assert.equal(bonusMet({ kind: 'no-assist' }, stats()), true)
  assert.equal(bonusMet({ kind: 'no-assist' }, stats({ assistUsed: true })), false)
  assert.equal(bonusMet({ kind: 'collect', n: 4 }, stats({ collected: 4 })), true)
  assert.equal(bonusMet({ kind: 'collect', n: 4 }, stats({ collected: 3 })), false)
})

test('Three named goals: finished always, on time at par, and the mission goal', () => {
  const def = { par: 120, bonus: { kind: 'hull', min: 70 } }
  assert.deepEqual(evaluateGoals(def, stats({ time: 120, hull: 100 })), [true, true, true])
  assert.deepEqual(evaluateGoals(def, stats({ time: 120.1, hull: 100 })), [true, false, true])
  assert.deepEqual(evaluateGoals(def, stats({ time: 60, hull: 50 })), [true, true, false])
  assert.deepEqual(evaluateGoals(def, stats({ time: 999, hull: 1 })), [true, false, false])
})

test('Stars are the number of goals met', () => {
  assert.equal(starsFrom([true, false, false]), 1)
  assert.equal(starsFrom([true, true, false]), 2)
  assert.equal(starsFrom([true, false, true]), 2)
  assert.equal(starsFrom([true, true, true]), 3)
})

test('Score = 1000 + time left × 5 + hull × 3 + combo × 50 + collected × 25', () => {
  const par = 100
  const base = scoreFor({ par }, stats({ time: 100, hull: 0 }), 'mudah')
  assert.equal(base, 1000)
  assert.equal(scoreFor({ par }, stats({ time: 60, hull: 0 }), 'mudah'), 1000 + 40 * 5)
  assert.equal(scoreFor({ par }, stats({ time: 100, hull: 80 }), 'mudah'), 1000 + 80 * 3)
  assert.equal(scoreFor({ par }, stats({ time: 100, hull: 0, combo: 3 }), 'mudah'), 1000 + 150)
  assert.equal(scoreFor({ par }, stats({ time: 100, hull: 0, collected: 4 }), 'mudah'), 1000 + 100)
  assert.equal(scoreFor({ par }, stats({ time: 250, hull: 0 }), 'mudah'), 1000, 'late time never subtracts')
})

test('Score is multiplied 1 / 1.25 / 1.5 by difficulty and rounded', () => {
  const run = stats({ time: 60, hull: 90, combo: 2 })
  const raw = 1000 + 40 * 5 + 90 * 3 + 2 * 50
  assert.equal(scoreFor({ par: 100 }, run, 'mudah'), raw)
  assert.equal(scoreFor({ par: 100 }, run, 'normal'), Math.round(raw * 1.25))
  assert.equal(scoreFor({ par: 100 }, run, 'sulit'), Math.round(raw * 1.5))
})

test('Starting again from a checkpoint costs 200 points, never below zero', () => {
  assert.equal(checkpointPenalty, 200)
  const run = stats({ time: 100, hull: 0 })
  assert.equal(scoreFor({ par: 100 }, run, 'mudah', { fromCheckpoint: true }), 800)
  assert.equal(scoreFor({ par: 100 }, run, 'sulit', { fromCheckpoint: true }), 1500 - 200)
})

test('Longest streak of first-try answers is the combo', () => {
  assert.equal(longestStreak([]), 0)
  assert.equal(longestStreak([false, false]), 0)
  assert.equal(longestStreak([true, true, false, true]), 2)
  assert.equal(longestStreak([true, false, true, true, true]), 3)
})

test('Every mission names a bonus goal the game can already judge', () => {
  const allowed = new Set(['hull', 'quiz-first-try', 'no-assist', 'no-scare', 'cargo', 'pings', 'beat-ghost']) // engine and collectibles arrive in 12B/12C
  for (const m of missions) {
    assert.ok(m.bonus, `${m.id} has a bonus`)
    assert.ok(allowed.has(m.bonus.kind), `${m.id}: ${m.bonus.kind}`)
    if (m.bonus.kind === 'hull') assert.ok(m.bonus.min >= 1 && m.bonus.min <= 100)
    if (m.bonus.kind === 'quiz-first-try') {
      const questions = m.objectives.reduce(
        (n, o) => n + (o.type === 'quiz' ? 1 : o.type === 'plan' ? o.quizzes.length : o.type === 'count-thunder' ? 1 : 0),
        0,
      )
      assert.ok(m.bonus.min >= 1 && m.bonus.min <= questions, `${m.id}: ${m.bonus.min} of ${questions}`)
    }
  }
})
