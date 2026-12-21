import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyMission, dateSeed, dailyId, dailySeedOf } from '../src/game/daily.ts'
import { hazardsOf, relative } from '../src/world/hazards.ts'
import { play } from '../scripts/bot.mjs'

const seeds = Array.from({ length: 40 }, (_, i) => 20260101 + i * 7)
const origin = { x: 0, z: 0, heading: 0 }

test('13E daily: the date makes the seed, and the id round-trips', () => {
  assert.equal(dateSeed(new Date(2026, 11, 21)), 20261221)
  assert.equal(dateSeed(new Date(2027, 0, 5)), 20270105)
  assert.equal(dailyId(20261221), 'harian-20261221')
  assert.equal(dailySeedOf('harian-20261221'), 20261221)
  assert.equal(dailySeedOf('harian-abc'), null)
  assert.equal(dailySeedOf('lepas-tambat'), null)
})

test('13E daily: the same seed gives the same mission, and days differ', () => {
  for (const s of seeds) assert.deepEqual(dailyMission(s), dailyMission(s))
  const shapes = new Set(seeds.map((s) => JSON.stringify(dailyMission(s).objectives)))
  assert.ok(shapes.size >= 35, `${shapes.size} different voyages in 40 days`)
})

test('13E daily: 3–4 goals of kinds the campaign already has, one phenomenon, wind, and questions by slot or pool', () => {
  const kinds = new Set()
  for (const s of seeds) {
    const m = dailyMission(s)
    assert.equal(m.variant.kind, 'daily')
    assert.equal(m.id, dailyId(s))
    const real = m.objectives.length
    assert.ok(real >= 3 && real <= 4, `${s}: ${real} goals`)
    assert.equal(m.phenomena.length, 1)
    assert.ok(m.wind && m.wind.speed >= 6)
    assert.ok(m.par >= 100 && m.par <= 900, `${s}: par ${m.par}`)
    for (const o of m.objectives) {
      kinds.add(o.type)
      if (o.type === 'quiz') assert.ok(o.pool && o.konsep && !o.id, 'a daily question is a slot, never a fixed id')
      if (o.type === 'gate-quiz') assert.ok(o.pool && !o.id)
    }
    assert.ok(m.objectives.some((o) => ['reach', 'rescue', 'coordinate'].includes(o.type)), 'at least one leg')
  }
  for (const k of ['reach', 'rescue', 'gate-quiz', 'quiz', 'count-thunder', 'coordinate', 'field-quiz', 'sonar-profile', 'dive-find', 'census'])
    assert.ok(kinds.has(k), `${k} comes up within 40 days`)
})

test('13E daily: no goal, raft or buoy lies inside a reef, rock or shoal', () => {
  for (const s of seeds) {
    const m = dailyMission(s)
    const hazards = hazardsOf(m, origin, 1.3)
    assert.ok(hazards.length >= 6)
    for (const o of m.objectives) {
      const at = o.at && 'fwd' in o.at ? relative(origin, o.at.fwd, o.at.right) : o.at && 'north' in o.at ? { x: o.at.east, z: -o.at.north } : null
      if (!at) continue
      for (const h of hazards) assert.ok(Math.hypot(h.x - at.x, h.z - at.z) > h.radius + (o.radius ?? 14) + 4, `${s}: ${o.type} inside a ${h.kind}`)
    }
    // Also with the lighter Easy density, where fewer reefs are drawn.
    assert.ok(hazardsOf(m, origin, 0.6).length > 0)
  }
})

test('13E daily: the bot finishes every daily voyage of 40 days on Easy, within par, and on Hard', () => {
  const late = []
  for (const s of seeds) {
    const m = dailyMission(s)
    const easy = play(m, 'mudah', 'mahir')
    assert.ok(easy.ok, `${s} Mudah: ${easy.reason} ${easy.note ?? ''}`)
    if (easy.time > m.par) late.push(`${s}: ${Math.round(easy.time)} s of par ${m.par}`)
    const hard = play(m, 'sulit', 'mahir')
    assert.ok(hard.ok, `${s} Sulit: ${hard.reason} ${hard.note ?? ''}`)
  }
  assert.deepEqual(late, [], 'the good pilot makes the time star every day on Easy')
})
