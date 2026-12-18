import test from 'node:test'
import assert from 'node:assert/strict'
import { missions, missionById } from '../src/game/missions.ts'
import { difficulties, rulesFor } from '../src/game/difficulty.ts'
import { corridorWidth, hazardsOf, legClear, legsFor } from '../src/world/hazards.ts'

const origin = { x: 0, z: 0, heading: 0 }

test('every level scales the scattered hazards: Mudah has fewer, Sulit more, Normal is unchanged', () => {
  const m = missionById('jalur-suar')
  const base = hazardsOf(m, origin)
  const counts = Object.fromEntries(difficulties.map((l) => [l, hazardsOf(m, origin, rulesFor(l).hazardDensity).length]))
  assert.deepEqual(hazardsOf(m, origin, rulesFor('normal').hazardDensity), base)
  assert.ok(counts.mudah < counts.normal && counts.normal < counts.sulit, JSON.stringify(counts))
  assert.equal(counts.mudah, Math.round(m.hazardField.count * rulesFor('mudah').hazardDensity))
})

test('a lower density keeps the first hazards of a higher one, so a level never moves a reef', () => {
  const m = missionById('jalur-suar')
  const easy = hazardsOf(m, origin, rulesFor('mudah').hazardDensity)
  const normal = hazardsOf(m, origin, rulesFor('normal').hazardDensity)
  for (const h of easy) assert.ok(normal.some((o) => o.x === h.x && o.z === h.z && o.radius === h.radius), 'an easy hazard is missing from Normal')
})

test('fixed hazards do not depend on the level', () => {
  const m = missionById('sinyal-darurat')
  for (const l of difficulties) assert.equal(hazardsOf(m, origin, rulesFor(l).hazardDensity).length, m.hazards.length)
})

test('at every level a straight run to each goal still has a clear corridor', () => {
  for (const m of missions) {
    if (!m.hazardField) continue
    for (const l of difficulties) {
      const list = hazardsOf(m, origin, rulesFor(l).hazardDensity)
      for (const [p, q] of legsFor(origin, m)) assert.equal(legClear(p, q, list), true, `${m.id} (${l}): a leg is blocked`)
      for (const [, q] of legsFor(origin, m)) for (const h of list) assert.ok(Math.hypot(q.x - h.x, q.z - h.z) - h.radius > corridorWidth / 2, `${m.id} (${l}): a goal is too close to a hazard`)
    }
  }
})

test('the time star is possible: par is longer than any wait the mission itself imposes', () => {
  for (const m of missions) {
    const waits = m.objectives.filter((o) => o.type === 'survive').map((o) => o.seconds)
    for (const seconds of waits) assert.ok(m.par >= seconds + 20, `${m.id}: par ${m.par} s leaves no room after a ${seconds} s wait`)
    if (m.timer !== undefined) assert.ok(m.par < m.timer, `${m.id}: par ${m.par} s is not under the ${m.timer} s limit`)
  }
})
