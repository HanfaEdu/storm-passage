import test from 'node:test'
import assert from 'node:assert/strict'
import { crossesGate, layoutGates, openHeading, GateBoard, fitsGates, gateWidth } from '../src/game/gates.ts'
import { Combo } from '../src/game/combo.ts'
import { Adaptive, pick, startLevel } from '../src/edu/adaptive.ts'
import { deadAngle, wrapPi } from '../src/simulation/wind.ts'

const g = { x: 0, z: -100, facing: 0 }
test('path across the gate line counts, in either direction', () => {
  assert.equal(crossesGate({ x: 0, z: -90 }, { x: 0, z: -110 }, g), true)
  assert.equal(crossesGate({ x: 0, z: -110 }, { x: 0, z: -90 }, g), true)
})
test('path beside or short of the gate does not count', () => {
  assert.equal(crossesGate({ x: 20, z: -90 }, { x: 20, z: -110 }, g), false)
  assert.equal(crossesGate({ x: 0, z: -90 }, { x: 0, z: -99 }, g), false)
  assert.equal(crossesGate({ x: -20, z: -100 }, { x: 20, z: -100 }, g), false) // parallel to the line
  assert.equal(crossesGate({ x: gateWidth / 2 - 1, z: -90 }, { x: gateWidth / 2 - 1, z: -110 }, g), true)
  assert.equal(crossesGate({ x: gateWidth / 2 + 1, z: -90 }, { x: gateWidth / 2 + 1, z: -110 }, g), false)
})
test('rotated gates', () => {
  const east = { x: 100, z: 0, facing: Math.PI / 2 }
  assert.equal(crossesGate({ x: 90, z: 0 }, { x: 110, z: 0 }, east), true)
  assert.equal(crossesGate({ x: 0, z: -10 }, { x: 0, z: 10 }, east), false)
})
test('layout: spacing, distance and letters', () => {
  const gates = layoutGates({ from: { x: 0, z: 0 }, heading: 0, count: 3, distance: 150, spacing: 40 })
  assert.deepEqual(gates.map((x) => x.label), ['A', 'B', 'C'])
  assert.deepEqual(gates.map((x) => Math.round(x.x)), [-40, 0, 40])
  assert.ok(gates.every((x) => Math.round(x.z) === -150))
})
test('layout keeps the row out of the dead zone', () => {
  const dead = deadAngle(0)
  for (let k = 0; k < 24; k++) {
    const heading = (k * Math.PI) / 12
    const windFrom = 1.1
    const h = openHeading(heading, windFrom, dead)
    assert.ok(Math.abs(wrapPi(h - windFrom)) >= dead, `heading ${heading}`)
  }
  assert.equal(openHeading(2, 0, dead), 2)
})
test('board: right gate finishes, wrong gate sinks and is not chosen again', () => {
  const gates = layoutGates({ from: { x: 0, z: 0 }, heading: 0, count: 3, distance: 150, spacing: 40 })
  const b = new GateBoard(gates, 2)
  assert.equal(b.step({ x: -40, z: -140 }, { x: -40, z: -160 })?.type, 'wrong')
  assert.equal(b.open, 2)
  assert.equal(b.step({ x: -40, z: -140 }, { x: -40, z: -160 }), null)
  assert.equal(b.step({ x: 40, z: -140 }, { x: 40, z: -160 })?.type, 'right')
  assert.equal(b.done, true)
  assert.equal(b.step({ x: 0, z: -140 }, { x: 0, z: -160 }), null)
  assert.equal(b.wrongCount, 1)
})
test('gate-fit rule', () => {
  assert.equal(fitsGates({ tanya: 'x', pilihan: ['a', 'b', 'c'] }), true)
  assert.equal(fitsGates({ tanya: 'x', pilihan: ['a', 'b', 'c', 'd'] }), false)
  assert.equal(fitsGates({ tanya: 'x'.repeat(141), pilihan: ['a', 'b'] }), false)
})
test('combo: up to x5, miss resets, no spirit after a miss', () => {
  const c = new Combo()
  const got = [1, 2, 3, 4, 5, 6].map(() => c.right(true).level)
  assert.deepEqual(got, [1, 2, 3, 4, 5, 5])
  assert.equal(c.best, 5)
  c.wrong()
  assert.equal(c.level, 1)
  assert.deepEqual(c.right(false), { gained: 0, power: false, level: 1 })
})
test('spirit: +20 x combo, full gives one power', () => {
  const c = new Combo()
  c.right(true) // 20
  c.right(true) // +40 = 60
  assert.equal(c.spirit, 60)
  const r = c.right(true) // +60 = 120 -> power, 20 left
  assert.equal(r.power, true)
  assert.equal(c.spirit, 20)
  assert.equal(c.stored, 1)
  assert.equal(c.use(), true)
  assert.equal(c.use(), false)
})
const pool = [1, 1, 1, 2, 2, 2, 3, 3, 3].map((t, i) => ({ id: `t-${i}`, tanya: 'q', pilihan: ['a', 'b'], benar: 0, petunjuk: 'p', pembahasan: 'b', tingkat: t }))
test('adaptive: start levels, up after two, down after a miss', () => {
  assert.equal(startLevel('mudah'), 1)
  assert.equal(startLevel('normal'), 2)
  const a = new Adaptive(1)
  a.record(true)
  assert.equal(a.level, 1)
  a.record(true)
  assert.equal(a.level, 2)
  a.record(false)
  assert.equal(a.level, 1)
  a.record(false)
  assert.equal(a.level, 1)
  const b = new Adaptive(3)
  b.record(true); b.record(true)
  assert.equal(b.level, 3)
})
test('adaptive pick: level, no duplicates, nearest level, review once', () => {
  const used = new Set()
  const seen = []
  for (let i = 0; i < 9; i++) {
    const p = pick(pool, 2, { used })
    seen.push(p.soal.id)
    used.add(p.soal.id)
  }
  assert.equal(new Set(seen).size, 9)
  assert.equal(pick(pool, 2, { used }), undefined)
  const only3 = pool.filter((s) => s.tingkat === 3)
  assert.equal(pick(only3, 1, { used: new Set() }).soal.tingkat, 3)
  const r = pick(pool, 2, { used: new Set(), review: ['t-7'] })
  assert.deepEqual([r.soal.id, r.review], ['t-7', true])
  assert.equal(pick(pool, 2, { used: new Set(), review: ['t-7'], reviewGiven: true }).review, false)
  assert.equal(pick(pool, 2, { used: new Set(['t-7']), review: ['t-7'] }).review, false)
})

import { chooseReward, rewardWeights, wrongGateDamage } from '../src/game/powers.ts'
test('rewards: only powers that make sense, low battery favours Solar Charge', () => {
  const none = { battery: null, hull: 100, hazards: false, wind: false, waves: false }
  assert.deepEqual(rewardWeights(none).map(([p]) => p), ['tambal-lambung'])
  const all = { battery: 0.1, hull: 40, hazards: true, wind: true, waves: true }
  assert.equal(rewardWeights(all).length, 5)
  const w = Object.fromEntries(rewardWeights(all))
  assert.ok(w['isi-surya'] > w['mata-elang'])
  assert.equal(chooseReward(none, () => 0.99), 'tambal-lambung')
  assert.equal(chooseReward(all, () => 0), 'angin-buritan')
  assert.equal(chooseReward(all, () => 0.999999), 'penenang-ombak')
  const seen = new Set()
  for (let i = 0; i < 200; i++) seen.add(chooseReward(all, Math.random))
  assert.equal(seen.size, 5)
})
test('wrong gate damage by level', () => {
  assert.equal(wrongGateDamage('mudah'), 0)
  assert.equal(wrongGateDamage('normal'), 5)
  assert.ok(wrongGateDamage('sulit') > 5)
})
