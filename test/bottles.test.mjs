import assert from 'node:assert/strict'
import test from 'node:test'
import { bottleRadius, bottlesOf, bottlesWon, cardKey, cardQuestion, isCardKey, reachedBottle, settleBottle } from '../src/game/bottles.ts'
import { addJournal, emptyProgress, sanitizeProgress } from '../src/game/progress.ts'
import { missions } from '../src/game/missions.ts'

const at = (fwd, right) => ({ x: right, z: -fwd })

test('bottles come from the mission spots, all floating', () => {
  const list = bottlesOf([{ fwd: 100, right: 20 }, { fwd: 200, right: -30 }], at)
  assert.deepEqual(list, [{ x: 20, z: -100, state: 'floating' }, { x: -30, z: -200, state: 'floating' }])
  assert.deepEqual(bottlesOf(undefined, at), [])
})

test('a bottle is reached inside its radius only, and one question at a time', () => {
  const list = bottlesOf([{ fwd: 100, right: 0 }, { fwd: 110, right: 0 }], at)
  assert.equal(reachedBottle(list, { x: 0, z: 0 }), -1)
  assert.equal(reachedBottle(list, { x: 0, z: -100 + bottleRadius - 0.1 }), 0)
  assert.equal(reachedBottle(list, { x: 0, z: -100 + bottleRadius + 5 }), -1)
  list[0].state = 'open'
  assert.equal(reachedBottle(list, { x: 0, z: -105 }), -1, 'nothing is picked up while a question is open')
})

test('a right answer wins the bottle, a wrong one loses it, and a settled bottle stays settled', () => {
  const list = bottlesOf([{ fwd: 50, right: 0 }, { fwd: 90, right: 0 }, { fwd: 130, right: 0 }], at)
  assert.equal(settleBottle(list, 0, true), false, 'not open yet')
  list[0].state = 'open'
  assert.equal(settleBottle(list, 0, true), true)
  list[1].state = 'open'
  assert.equal(settleBottle(list, 1, false), true)
  assert.deepEqual(list.map((b) => b.state), ['won', 'lost', 'floating'])
  assert.equal(bottlesWon(list), 1)
  assert.equal(reachedBottle(list, { x: 0, z: -50 }), -1, 'a won bottle is not picked up twice')
  assert.equal(reachedBottle(list, { x: 0, z: -90 }), -1, 'a lost bottle is gone')
  assert.equal(settleBottle(list, 9, true), false)
})

test('Knowledge Cards are journal entries, added once', () => {
  assert.equal(cardKey('angin-3'), 'kartu:angin-3')
  assert.ok(isCardKey('kartu:x'))
  assert.ok(!isCardKey('whale'))
  assert.equal(cardQuestion('kartu:angin-3'), 'angin-3')
  assert.equal(cardQuestion('whale'), null)
  let p = addJournal(emptyProgress(), cardKey('angin-3'))
  p = addJournal(p, cardKey('angin-3'))
  assert.deepEqual(p.journal, ['kartu:angin-3'])
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(p))).journal, ['kartu:angin-3'])
})

test('missions with bottles have 2 to 4 of them, with a topic that exists in the bank', async () => {
  const withBottles = missions.filter((m) => m.bottles)
  assert.ok(withBottles.length >= 3)
  const { readdirSync } = await import('node:fs')
  const files = readdirSync(new URL('../src/edu/soal/', import.meta.url)).map((f) => f.replace('.json', ''))
  for (const m of withBottles) {
    assert.ok(m.bottles.spots.length >= 2 && m.bottles.spots.length <= 4, m.id)
    assert.ok(files.includes(m.bottles.topic), `${m.id}: ${m.bottles.topic}`)
  }
})
