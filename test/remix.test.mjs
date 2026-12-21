import assert from 'node:assert/strict'
import test from 'node:test'
import { missions } from '../src/game/missions.ts'
import { remixMission, remixId, remixOf, remixById, floorBound } from '../src/game/remix.ts'
import { hazardsOf, relative } from '../src/world/hazards.ts'
import { play } from '../scripts/bot.mjs'

const origin = { x: 0, z: 0, heading: 0 }
const seeds = [1, 2, 3, 4, 5, 6]
const at = (o) => (o.at && 'fwd' in o.at ? relative(origin, o.at.fwd, o.at.right) : o.at && 'north' in o.at ? { x: o.at.east, z: -o.at.north } : null)

test('13E remix: ids round-trip, and the seed makes the same remix every time', () => {
  assert.equal(remixId('lepas-tambat', 7), 'remix-lepas-tambat-7')
  assert.deepEqual(remixOf('remix-pulang-sebelum-badai-123'), { base: 'pulang-sebelum-badai', seed: 123 })
  assert.equal(remixOf('lepas-tambat'), null)
  assert.equal(remixById('remix-nope-1'), undefined)
  for (const m of missions) for (const s of seeds) assert.deepEqual(remixMission(m, s), remixMission(m, s))
  assert.deepEqual(remixById('remix-jalur-suar-4'), remixMission(missions.find((m) => m.id === 'jalur-suar'), 4))
})

test('13E remix: the original is left untouched, and the remix is marked', () => {
  for (const m of missions) {
    const before = JSON.stringify(m)
    const r = remixMission(m, 9)
    assert.equal(JSON.stringify(m), before, m.id)
    assert.deepEqual(r.variant, { kind: 'remix', base: m.id, seed: 9 })
    assert.equal(r.id, remixId(m.id, 9))
    assert.equal(r.number, m.number, 'the texts of the original')
    assert.equal(r.objectives.length, m.objectives.length)
    assert.deepEqual(r.bonus, m.bonus)
  }
})

test('13E remix: every attempt differs (wind, weather, targets or phenomenon)', () => {
  for (const m of missions) {
    const shapes = new Set(seeds.map((s) => JSON.stringify([remixMission(m, s).wind, remixMission(m, s).calm, remixMission(m, s).stormier, remixMission(m, s).phenomena, remixMission(m, s).objectives])))
    assert.ok(shapes.size >= (floorBound(m) ? 2 : 5), `${m.id}: ${shapes.size} different remixes of 6`)
  }
})

test('13E remix: a mission on the sea moves its targets, one on the sea floor keeps its places', () => {
  for (const m of missions) {
    const moved = seeds.some((s) => JSON.stringify(remixMission(m, s).objectives) !== JSON.stringify(m.objectives))
    const places = (d) => d.objectives.map((o) => JSON.stringify(o.at ?? null))
    if (floorBound(m)) for (const s of seeds) assert.deepEqual(places(remixMission(m, s)), places(m), `${m.id} stays put`)
    else if (m.objectives.some((o) => o.at)) assert.ok(moved, `${m.id} moves`)
  }
  // The turn is at most 0.8 rad and the stretch within ±30%: no target ends up further than 1.3× its old distance.
  for (const m of missions.filter((x) => !floorBound(x))) {
    for (const s of seeds) {
      const r = remixMission(m, s)
      r.objectives.forEach((o, i) => {
        const a = at(o)
        const b = at(m.objectives[i])
        if (!a || !b) return
        const d0 = Math.hypot(b.x, b.z)
        const d1 = Math.hypot(a.x, a.z)
        assert.ok(d1 <= d0 * 1.31 + 2 && d1 >= d0 * 0.69 - 2, `${m.id}: ${Math.round(d0)} → ${Math.round(d1)}`)
      })
    }
  }
})

test('13E remix: one more phenomenon on the sea, never on a target; questions are slots (the plan keeps its pair)', () => {
  for (const m of missions) {
    for (const s of seeds) {
      const r = remixMission(m, s)
      if (!floorBound(m)) {
        assert.ok((r.phenomena?.length ?? 0) >= (m.phenomena?.length ?? 0), m.id)
      }
      for (const o of r.objectives) if (o.type === 'gate-quiz') assert.ok(!o.id, `${m.id}: a gate question is drawn from its topic`)
      for (const o of r.objectives) if (o.type === 'quiz') assert.ok(!o.id || m.id === 'x')
    }
  }
  const extra = missions.filter((m) => !floorBound(m) && !m.objectives.some((o) => o.type === 'star-south')).filter((m) => seeds.every((s) => remixMission(m, s).phenomena.length > (m.phenomena?.length ?? 0)))
  assert.ok(extra.length >= 9, `${extra.length} sea missions always get the extra phenomenon`)
})

test('13E remix: no target ends inside a reef, rock or shoal (also at the other densities)', () => {
  for (const m of missions) {
    for (const s of seeds) {
      const r = remixMission(m, s)
      for (const density of [0.6, 1, 1.3]) {
        const hazards = hazardsOf(r, origin, density)
        for (const o of r.objectives) {
          const p = at(o)
          if (!p) continue
          for (const h of hazards) {
            // A raft is meant to sit among rocks (the campaign's own rescue): it must only never be inside one.
            const reach = (o.radius ?? 6) * (o.type === 'rescue' ? 0 : 0.5)
            assert.ok(Math.hypot(h.x - p.x, h.z - p.z) > h.radius + reach, `${r.id}: ${o.type} in a ${h.kind}`)
          }
        }
      }
    }
  }
})

test('13E remix: the bot finishes the remix of every mission, on Easy and Normal', () => {
  const failed = []
  for (const m of missions) {
    for (const s of [11, 12, 13]) {
      const r = remixMission(m, s)
      for (const level of ['mudah', 'normal']) {
        const out = play(r, level, 'mahir')
        if (!out.ok) failed.push(`${r.id} ${level}: ${out.reason} ${out.note ?? ''}`)
      }
    }
  }
  assert.deepEqual(failed, [])
})
