import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PhenomenaField, effectOn, flingVector, fogAmount, spawn, step, done, timing, kinds, maxActive,
  spoutPull, spoutDangerRadius, spoutCatchSeconds, maxFling, minFling, dirOf,
} from '../src/world/phenomena.ts'

const origin = { x: 0, z: 0, heading: 0 }
const wind = { from: 0, speed: 8 } // from the bow: blows towards +Z (astern)
const normal = { hullDamage: 1 }
const up = (def, i = 0) => ({ ...spawn(def, origin, wind, i), phase: 'aktif', t: 0 })

test('a mission position is placed like a goal: fwd ahead, right to starboard', () => {
  const p = spawn({ kind: 'whirlpool', at: { fwd: 100, right: 40 }, start: 0 }, { x: 10, z: 20, heading: Math.PI / 2 }, wind)
  // heading +90deg: ahead is +x, starboard is +z
  assert.ok(Math.abs(p.x - 110) < 1e-9)
  assert.ok(Math.abs(p.z - 60) < 1e-9)
})

test('every phenomenon has a warning phase first, then active, then fades', () => {
  for (const kind of kinds) {
    let p = spawn({ kind, at: { fwd: 0, right: 0 }, start: 0 }, origin, wind)
    assert.equal(p.phase, 'tanda')
    const T = timing[kind]
    assert.ok(T.tanda >= 4, kind + ' has a visible warning')
    p = step(p, T.tanda + 0.01)
    assert.equal(p.phase, 'aktif')
    p = step(p, T.aktif + 0.01)
    assert.equal(p.phase, 'reda')
    assert.equal(done(p), false)
    p = step(p, T.reda + 0.01)
    assert.ok(done(p))
  }
})

test('the waterspout warning lasts 10 s and it does no harm while it warns', () => {
  assert.equal(timing.waterspout.tanda, 10)
  const p = spawn({ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 }, origin, wind)
  const e = effectOn(p, { x: 5, z: 5, speed: 5, heading: 0 }, normal)
  assert.deepEqual(e.push, { x: 0, z: 0 })
  assert.equal(e.spin, 0)
})

test('a waterspout drifts with the wind at 3-6 m/s and only once it is up', () => {
  const p = spawn({ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 }, origin, wind)
  const speed = Math.hypot(p.vx, p.vz)
  assert.ok(speed >= 3 && speed <= 6, String(speed))
  assert.ok(p.vz > 0 && Math.abs(p.vx) < 1e-9) // wind from ahead blows astern
  const warn = step(p, 5)
  assert.equal(warn.z, p.z)
  const act = step({ ...p, phase: 'aktif' }, 5)
  assert.ok(act.z > p.z)
})

test('the pull of a waterspout rises as the boat gets closer and is zero beyond 60 m', () => {
  assert.equal(spoutPull(61), 0)
  let last = 0
  for (const d of [55, 45, 35, 25, 10, 1]) {
    const v = spoutPull(d)
    assert.ok(v > last, `pull at ${d}`)
    last = v
  }
  const p = up({ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 })
  const far = effectOn(p, { x: 80, z: 0, speed: 5, heading: 0 }, normal)
  assert.deepEqual(far.push, { x: 0, z: 0 })
  const near = effectOn(p, { x: 40, z: 0, speed: 5, heading: 0 }, normal)
  assert.ok(near.push.x < 0, 'pulled towards the centre')
  assert.equal(effectOn(p, { x: 10, z: 0, speed: 5, heading: 0 }, normal).spin > 0, true)
})

test('the throw leaves the centre, is 80-150 m long and never more', () => {
  for (let i = 0; i < 40; i++) {
    const p = up({ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 }, i)
    const boat = { x: 10, z: -4 }
    const f = flingVector(p, boat)
    const len = Math.hypot(f.x, f.z)
    assert.ok(len >= minFling - 1e-9 && len <= maxFling + 1e-9, String(len))
    // The end point is further from the centre than the boat was.
    assert.ok(Math.hypot(boat.x + f.x - p.x, boat.z + f.z - p.z) > Math.hypot(boat.x - p.x, boat.z - p.z))
  }
})

test('caught for 2.5 s: thrown, hull -15 (x difficulty), cargo -30, sail -50% for 8 s; only once', () => {
  const field = new PhenomenaField([{ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 }], origin, wind)
  const boat = { x: 0, z: 0, speed: 5, heading: 0 }
  const shots = []
  let elapsed = 0
  for (let i = 0; i < 40 * 20; i++) {
    elapsed += 0.05
    // Keep the boat on the (moving) centre once the spout is up.
    const p = field.active[0]
    if (p) { boat.x = p.x; boat.z = p.z }
    shots.push(...field.update(0.05, elapsed, boat, { hullDamage: 0.6 }).shots)
  }
  const types = shots.map((s) => s.type).sort()
  assert.deepEqual(types, ['cargo', 'fling', 'hit', 'sail'])
  assert.ok(Math.abs(shots.find((s) => s.type === 'hit').damage - 9) < 1e-9)
  assert.equal(shots.find((s) => s.type === 'cargo').amount, 30)
  assert.deepEqual({ ...shots.find((s) => s.type === 'sail') }, { type: 'sail', factor: 0.5, seconds: 8 })
  assert.ok(spoutCatchSeconds === 2.5)
})

test('sailing across its path 6 s ahead of the spout means it never catches the boat', () => {
  const field = new PhenomenaField([{ kind: 'waterspout', at: { fwd: 0, right: 0 }, start: 0 }], origin, wind)
  const first = field.update(0.05, 0, { x: 0, z: 0, speed: 5, heading: 0 }, normal)
  assert.deepEqual(first.started, ['waterspout'])
  // Let the warning run out, then sail across its track, 6 s of its travel ahead of it, at 8 m/s.
  let elapsed = 0
  while (field.active[0].phase === 'tanda') field.update(0.05, (elapsed += 0.05), { x: 500, z: 500, speed: 0, heading: 0 }, normal)
  const p = field.active[0]
  // The boat crosses the spout's track 5 s from now; the spout reaches that point 6 s after the boat has passed it.
  const crossing = p.z + Math.hypot(p.vx, p.vz) * 11
  const boat = { x: -40, z: crossing, speed: 8, heading: Math.PI / 2 }
  let worst = Infinity
  let caught = false
  for (let i = 0; i < 400; i++) {
    boat.x += boat.speed * 0.05
    const r = field.update(0.05, (elapsed += 0.05), boat, normal)
    if (r.shots.length) caught = true
    const s = field.active[0]
    if (s) worst = Math.min(worst, Math.hypot(boat.x - s.x, boat.z - s.z))
  }
  assert.equal(caught, false)
  // A slow spout (3 m/s) edges into the 25 m ring for a moment, but the catch needs 2.5 s inside it.
  assert.ok(worst > 15, `closest ${worst}`)
})

test('a current helps a boat going with it and holds back one going against it', () => {
  const p = up({ kind: 'current', at: { fwd: 0, right: 0 }, start: 0, heading: 0, speed: 3 })
  const e = effectOn(p, { x: 10, z: 0, speed: 8, heading: 0 }, normal)
  const d = dirOf(0)
  const along = (heading) => e.push.x * dirOf(heading).x + e.push.z * dirOf(heading).z
  assert.ok(along(0) > 2.9 && along(0) < 3.1, 'with the current: faster')
  assert.ok(along(Math.PI) < -2.9, 'against: slower')
  assert.ok(Math.abs(along(Math.PI / 2)) < 1e-9, 'across it: carried sideways, not faster')
  assert.ok(Math.abs(e.push.x - d.x * 3) < 1e-9)
  assert.deepEqual(effectOn(p, { x: 500, z: 0, speed: 8, heading: 0 }, normal).push, { x: 0, z: 0 })
})

test('a whirlpool pulls in, hurts only at the middle, and scales damage with the difficulty', () => {
  const p = up({ kind: 'whirlpool', at: { fwd: 0, right: 0 }, start: 0, radius: 70 })
  const edge = effectOn(p, { x: 60, z: 0, speed: 8, heading: 0 }, normal)
  const mid = effectOn(p, { x: 10, z: 0, speed: 8, heading: 0 }, normal)
  assert.equal(edge.damage, 0)
  assert.equal(mid.damage, 4)
  assert.equal(effectOn(p, { x: 10, z: 0, speed: 8, heading: 0 }, { hullDamage: 1.4 }).damage, 5.6)
  assert.ok(mid.push.x < 0)
  assert.ok(Math.hypot(mid.push.x, mid.push.z) > Math.hypot(edge.push.x, edge.push.z))
})

test('fog cuts sight to 60-120 m inside and fades in during the warning', () => {
  const p = up({ kind: 'fog', at: { fwd: 0, right: 0 }, start: 0, radius: 200 })
  const e = effectOn(p, { x: 0, z: 0, speed: 8, heading: 0 }, normal)
  assert.equal(e.visibility, 60)
  assert.equal(effectOn(p, { x: 200, z: 0, speed: 8, heading: 0 }, normal).visibility, 120)
  assert.equal(effectOn(p, { x: 300, z: 0, speed: 8, heading: 0 }, normal).visibility, Infinity)
  const warning = { ...p, phase: 'tanda', t: 5 }
  const half = effectOn(warning, { x: 0, z: 0, speed: 8, heading: 0 }, normal).visibility
  assert.ok(half > 60 && half < 1000)
  assert.ok(fogAmount(60) === 1 && fogAmount(1000) === 0 && fogAmount(Infinity) === 0)
})

test('litter fouls the propeller only under engine; slow under sail it is collected', () => {
  const field = (boat) => {
    const f = new PhenomenaField([{ kind: 'debris', at: { fwd: 0, right: 0 }, start: 0 }], origin, wind)
    let shots = []
    for (let i = 0; i < 400; i++) shots.push(...f.update(0.05, i * 0.05, boat, normal).shots)
    return shots
  }
  const engine = field({ x: 0, z: 0, speed: 2, heading: 0, engine: true })
  assert.deepEqual(engine.map((s) => s.type), ['jam'])
  assert.equal(engine[0].seconds, 5)
  const sail = field({ x: 0, z: 0, speed: 2, heading: 0, engine: false })
  assert.deepEqual(sail.map((s) => s.type), ['collect'])
  assert.deepEqual(field({ x: 0, z: 0, speed: 9, heading: 0, engine: false }), [], 'too fast to collect')
})

test('fishing floats hold the boat 3 s and cost 50 points, once; a ship hits for 40', () => {
  const f = new PhenomenaField([
    { kind: 'fad', at: { fwd: 0, right: 0 }, start: 0 },
    { kind: 'ship', at: { fwd: 0, right: 0 }, start: 0, speed: 0 },
  ], origin, wind)
  const shots = []
  for (let i = 0; i < 400; i++) shots.push(...f.update(0.05, i * 0.05, { x: 0, z: 0, speed: 5, heading: 0 }, normal).shots)
  assert.deepEqual(shots.filter((s) => s.type === 'tangle'), [{ type: 'tangle', seconds: 3, points: -50 }])
  assert.deepEqual(shots.filter((s) => s.type === 'hit'), [{ type: 'hit', damage: 40, from: 'ship' }])
})

test('pumice halves the speed and takes 30% of the engine', () => {
  const p = up({ kind: 'pumice', at: { fwd: 0, right: 0 }, start: 0 })
  const e = effectOn(p, { x: 5, z: 5, speed: 8, heading: 0 }, normal)
  assert.equal(e.slow, 0.5)
  assert.equal(e.engine, 0.7)
})

test('never more than two phenomena are up at once; the others wait for a free place', () => {
  const defs = ['fog', 'whirlpool', 'current', 'pumice'].map((kind) => ({ kind, at: { fwd: 0, right: 0 }, start: 0 }))
  const f = new PhenomenaField(defs, origin, wind)
  let peak = 0
  let started = 0
  const boat = { x: 1e5, z: 1e5, speed: 0, heading: 0 }
  for (let i = 0; i < 20 * 700; i++) {
    const r = f.update(0.05, i * 0.05, boat, normal)
    started += r.started.length
    peak = Math.max(peak, f.active.length)
  }
  assert.equal(peak, maxActive)
  assert.equal(started, 4, 'all of them start in the end')
})

import { missions } from '../src/game/missions.ts'
import { alamCards } from '../src/edu/alam.ts'
import { initLang, t } from '../src/ui/strings.ts'
import { emptyProgress, recordNature, sanitizeProgress } from '../src/game/progress.ts'

test('every kind has an info card with words in Indonesian and English', () => {
  for (const kind of kinds) {
    assert.ok(alamCards[kind].icon.length > 10)
    for (const lang of ['id', 'en']) {
      initLang(new URLSearchParams('lang=' + lang), null)
      for (const part of ['title', 'text', 'fact', 'warn']) assert.ok(t(`alam.${kind}.${part}`)?.length > (part === "title" ? 3 : 8), `${lang} alam.${kind}.${part}`)
    }
  }
  assert.deepEqual(Object.keys(alamCards).sort(), [...kinds].sort())
})

test('the missions place phenomena in time, and the campaign meets every kind but lightning', () => {
  const met = new Set()
  for (const m of missions)
    for (const def of m.phenomena ?? []) {
      assert.ok(kinds.includes(def.kind))
      assert.ok(def.start >= 0 && Number.isFinite(def.at.fwd) && Number.isFinite(def.at.right))
      met.add(def.kind)
    }
  assert.deepEqual([...met].sort(), [...kinds].sort())
})

test('the info card is remembered once per kind and survives bad saves', () => {
  let p = recordNature(emptyProgress(), 'fog')
  p = recordNature(p, 'fog')
  assert.deepEqual(p.nature, ['fog'])
  assert.deepEqual(sanitizeProgress({ nature: ['fog', 3, null, 'ship'] }).nature, ['fog', 'ship'])
  assert.deepEqual(sanitizeProgress({ unlocked: 2 }).nature, [])
})
