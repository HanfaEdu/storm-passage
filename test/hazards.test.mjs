import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HazardTracker,
  corridorWidth,
  inside,
  legClear,
  placeHazards,
  legsFor,
  rockDamage,
  scatter,
  reefDamagePerSecond,
  reefSpeedCap,
  shoalSlowdown,
  repairKitAmount,
  pickKits,
  hazardsOf,
} from '../src/world/hazards.ts'
import { missionById } from '../src/game/missions.ts'

const origin = { x: 0, z: 0, heading: 0 }
const pose = (x, z, heading = 0) => ({ x, z, heading })

test('a hazard is placed relative to the start: fwd is -Z, right is +X, whatever the heading', () => {
  const [h] = placeHazards([{ kind: 'rock', at: { fwd: 100, right: 20 }, radius: 4 }], origin)
  assert.ok(Math.abs(h.x - 20) < 1e-9 && Math.abs(h.z + 100) < 1e-9)
  const [t] = placeHazards([{ kind: 'rock', at: { fwd: 100, right: 0 }, radius: 4 }], { x: 10, z: 10, heading: Math.PI / 2 })
  assert.ok(Math.abs(t.x - 110) < 1e-9 && Math.abs(t.z - 10) < 1e-9, `${t.x},${t.z}`)
})

test('inside: the boat counts with its bow, middle and stern points', () => {
  const rock = { kind: 'rock', x: 0, z: -30, radius: 5 }
  assert.equal(inside(rock, pose(0, 0)), false)
  // bow is 5.55 m ahead (-Z at heading 0): the middle is 24 m away, the bow 18.45 m
  assert.equal(inside(rock, pose(0, -19)), false)
  assert.equal(inside(rock, pose(0, -26)), true, 'the bow is 0.45 m inside the circle')
  assert.equal(inside(rock, pose(0, -35)), true, 'the stern reaches it from the other side')
  assert.equal(inside(rock, pose(0, -45)), false)
  assert.equal(inside(rock, pose(40, -30)), false)
})

test('rock damage is proportional to speed (12 × speed / 10)', () => {
  assert.equal(rockDamage(10), 12)
  assert.equal(rockDamage(5), 6)
  assert.equal(rockDamage(0), 0)
  assert.equal(rockDamage(-10), 12, 'backing into it hurts the same')
})

test('hitting a rock: damage once, the boat stops and bounces back, then a short grace', () => {
  const rock = { kind: 'rock', x: 0, z: -30, radius: 5 }
  const tracker = new HazardTracker([rock])
  const first = tracker.step(0.05, pose(0, -26), 10, { hullDamage: 1 })
  assert.equal(first.damage, 12)
  assert.equal(first.stop, true)
  assert.ok(first.push && first.push.z > 0, 'pushed back towards the boat (+Z), away from the rock')
  const again = tracker.step(0.05, pose(0, -26), 10, { hullDamage: 1 })
  assert.equal(again.damage, 0, 'no second hit while the grace lasts')
  tracker.step(2, pose(0, 0), 0, { hullDamage: 1 })
  assert.equal(tracker.step(0.05, pose(0, -26), 6, { hullDamage: 1 }).damage, 7.2)
})

test('the difficulty scales the damage', () => {
  const rock = { kind: 'rock', x: 0, z: -30, radius: 5 }
  assert.equal(new HazardTracker([rock]).step(0.05, pose(0, -26), 10, { hullDamage: 1.4 }).damage, 12 * 1.4)
  assert.equal(new HazardTracker([rock]).step(0.05, pose(0, -26), 10, { hullDamage: 0.6 }).damage, 12 * 0.6)
})

test('a reef hurts 4 per second while over it and caps the speed at 3 m/s', () => {
  const reef = { kind: 'reef', x: 0, z: -30, radius: 15 }
  const tracker = new HazardTracker([reef])
  const a = tracker.step(0.5, pose(0, -30), 12, { hullDamage: 1 })
  assert.equal(a.damage, reefDamagePerSecond * 0.5)
  assert.equal(a.speedCap, reefSpeedCap)
  assert.equal(a.stop, false)
  assert.equal(reefDamagePerSecond, 4)
  assert.equal(reefSpeedCap, 3)
  const off = tracker.step(0.5, pose(100, 100), 12, { hullDamage: 1 })
  assert.equal(off.damage, 0)
  assert.equal(off.speedCap, null)
})

test('a shoal only slows (60%), it never damages', () => {
  const shoal = { kind: 'shoal', x: 0, z: -30, radius: 20 }
  const r = new HazardTracker([shoal]).step(1, pose(0, -30), 12, { hullDamage: 1 })
  assert.equal(r.damage, 0)
  assert.equal(r.slow, shoalSlowdown)
  assert.equal(shoalSlowdown, 0.6)
  assert.equal(r.speedCap, null)
})

test('a rock beats a reef when the boat is over both', () => {
  const t = new HazardTracker([
    { kind: 'reef', x: 0, z: -30, radius: 40 },
    { kind: 'rock', x: 0, z: -30, radius: 5 },
  ])
  const r = t.step(0.05, pose(0, -26), 10, { hullDamage: 1 })
  assert.equal(r.stop, true)
  assert.ok(r.damage >= 12)
})

test('legClear: a leg keeps a corridor of at least 30 m', () => {
  const a = { x: 0, z: 0 }
  const b = { x: 0, z: -200 }
  assert.equal(legClear(a, b, [{ kind: 'rock', x: 40, z: -100, radius: 5 }]), true)
  assert.equal(legClear(a, b, [{ kind: 'rock', x: 18, z: -100, radius: 5 }]), false, '13 m from the line, needs 20')
  assert.equal(legClear(a, b, [{ kind: 'rock', x: 0, z: -210, radius: 10 }], corridorWidth), false, 'it sits right behind the goal: inside the corridor end cap')
  assert.equal(legClear(a, b, [{ kind: 'rock', x: 0, z: -300, radius: 10 }]), true)
  assert.equal(corridorWidth, 30)
})

test('scatter is deterministic, stays in its area and keeps every leg clear', () => {
  const legs = [
    [{ x: 0, z: 0 }, { x: 60, z: -150 }],
    [{ x: 60, z: -150 }, { x: -40, z: -330 }],
  ]
  const field = { seed: 5, count: 14, area: { fwd: [60, 400], right: [-150, 200] } }
  const a = scatter(field, origin, legs)
  const b = scatter(field, origin, legs)
  assert.deepEqual(a, b)
  assert.ok(a.length >= 10, `placed ${a.length}`)
  for (const h of a) {
    assert.ok(h.z <= -60 && h.z >= -400 && h.x >= -150 && h.x <= 200)
    assert.ok(h.radius > 0)
  }
  for (const [p, q] of legs) assert.equal(legClear(p, q, a), true)
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++)
      assert.ok(Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) >= a[i].radius + a[j].radius, 'hazards do not overlap')
  assert.notDeepEqual(scatter({ ...field, seed: 6 }, origin, legs), a)
})

test('repair kits give +25 once and are used up', () => {
  const kits = [{ x: 0, z: -50, taken: false }]
  assert.equal(repairKitAmount, 25)
  assert.equal(pickKits(kits, pose(0, 0)), 0)
  assert.equal(pickKits(kits, pose(0, -45)), 25)
  assert.equal(kits[0].taken, true)
  assert.equal(pickKits(kits, pose(0, -45)), 0)
})

test('Mission 3 has a reef field and Mission 5 rocks around the rafts, and every goal stays reachable', () => {
  for (const id of ['jalur-suar', 'sinyal-darurat']) {
    const m = missionById(id)
    assert.ok((m.hazards?.length ?? 0) + (m.hazardField?.count ?? 0) > 0, `${id} has hazards`)
  }
  assert.ok(missionById('jalur-suar').hazardField.count >= 10)
  assert.ok(missionById('sinyal-darurat').hazards.some((h) => h.kind === 'rock'))
  for (const id of ['jalur-suar', 'sinyal-darurat']) {
    const m = missionById(id)
    const list = hazardsOf(m, origin)
    const legs = legsFor(origin, m)
    assert.ok(legs.length >= 2)
    for (const [p, q] of legs) assert.equal(legClear(p, q, list), true, `${id}: a leg from ${p.x},${p.z} to ${q.x},${q.z} is blocked`)
    // no goal sits in or right beside a hazard
    for (const [, q] of legs) for (const h of list) assert.ok(Math.hypot(q.x - h.x, q.z - h.z) - h.radius > corridorWidth / 2, `${id}: a goal is too close to a hazard`)
  }
})
