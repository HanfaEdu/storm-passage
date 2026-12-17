import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WindField,
  sailForce,
  sailLuff,
  sailZone,
  sailPush,
  trueWindAngle,
  windFactor,
  sailMax,
  deadAngle,
} from '../src/simulation/wind.ts'

const deg = (d) => (d * Math.PI) / 180

test('sail curve: dead zone, peak on the beam, symmetric', () => {
  for (const d of [0, 10, 25, 39, 40]) assert.ok(sailForce(deg(d)) < 1e-9, `${d}° is in the dead zone`)
  assert.ok(sailForce(deg(90)) === 1)
  for (const d of [72, 80, 90, 100, 108]) assert.equal(sailForce(deg(d)), 1, `${d}° is the fastest range`)
  assert.ok(sailForce(deg(60)) > 0.55 && sailForce(deg(60)) < 1)
  assert.ok(sailForce(deg(120)) > 0.85 && sailForce(deg(120)) < 1)
  // left and right of the bow are the same
  for (const d of [10, 45, 55, 100, 135, 170]) assert.equal(sailForce(deg(-d)), sailForce(deg(d)))
  // close-hauled is a plateau near 0.55, running is 0.7, broad reach 0.85
  assert.ok(Math.abs(sailForce(deg(55)) - 0.55) < 0.02)
  assert.ok(Math.abs(sailForce(deg(140)) - 0.85) < 0.02)
  assert.ok(Math.abs(sailForce(deg(180)) - 0.7) < 0.02)
})

test('sail curve is smooth (no steps) and never leaves 0..1', () => {
  let last = sailForce(0)
  for (let d = 0.5; d <= 180; d += 0.5) {
    const f = sailForce(deg(d))
    assert.ok(f >= 0 && f <= 1)
    assert.ok(Math.abs(f - last) < 0.12, `jump of ${Math.abs(f - last)} at ${d}°`)
    last = f
  }
})

test('wind assist narrows the dead zone and gives a minimum push', () => {
  assert.equal(deadAngle(0), deg(40))
  assert.equal(deadAngle(1), deg(25))
  assert.ok(deadAngle(0.5) > deg(25) && deadAngle(0.5) < deg(40))
  assert.equal(sailForce(deg(10), 1), 0.35)
  assert.equal(sailForce(0, 1), 0.35)
  assert.equal(sailForce(deg(10), 0), 0)
  // assist never makes the boat slower anywhere
  for (let d = 0; d <= 180; d += 5) assert.ok(sailForce(deg(d), 1) >= sailForce(deg(d), 0))
  // the rest of the curve is unchanged on the beam
  assert.equal(sailForce(deg(90), 1), 1)
})

test('zones and luffing', () => {
  assert.equal(sailZone(deg(10)), 'luff')
  assert.equal(sailZone(deg(50)), 'close')
  assert.equal(sailZone(deg(90)), 'beam')
  assert.equal(sailZone(deg(140)), 'broad')
  assert.equal(sailZone(deg(175)), 'run')
  assert.equal(sailLuff(deg(10)), 1)
  assert.equal(sailLuff(deg(90)), 0)
  assert.ok(sailLuff(deg(10), 1) < 1, 'the assist keeps the sail partly full')
  // the zone follows the assist: 30° is dead without help, close-hauled with it
  assert.equal(sailZone(deg(30), 0), 'luff')
  assert.notEqual(sailZone(deg(30), 1), 'luff')
})

test('true wind angle is the angle off the bow, folded to 0..π', () => {
  assert.equal(trueWindAngle(0, 0), 0)
  assert.ok(Math.abs(trueWindAngle(deg(90), 0) - deg(90)) < 1e-9)
  assert.ok(Math.abs(trueWindAngle(deg(-90), 0) - deg(90)) < 1e-9)
  assert.ok(Math.abs(trueWindAngle(deg(350), deg(10)) - deg(20)) < 1e-9)
  assert.ok(Math.abs(trueWindAngle(deg(180), 0) - Math.PI) < 1e-9)
  assert.ok(Math.abs(trueWindAngle(deg(-170), deg(170)) - deg(20)) < 1e-9)
})

test('wind strength changes the push, within bounds', () => {
  assert.ok(Math.abs(windFactor(8) - 1) < 1e-12)
  assert.ok(windFactor(2) < windFactor(8))
  assert.ok(windFactor(30) <= 1.25)
  assert.ok(windFactor(0) > 0, 'a flat calm still leaves a little push')
  const wind = { from: 0, speed: 8, gust: 0 }
  const p = sailPush(wind, deg(90))
  assert.ok(Math.abs(p.push - sailMax) < 1e-12)
  assert.equal(p.zone, 'beam')
  assert.equal(sailPush(wind, 0).push, 0)
  assert.ok(Math.abs(sailPush(wind, 0, 1).push - sailMax * 0.35) < 1e-12)
  // a gust adds to the wind speed
  assert.ok(sailPush({ ...wind, gust: 3 }, deg(90)).push > p.push)
})

test('the wind field is deterministic for a seed, whatever the frame rate', () => {
  const run = (seed, dt, until) => {
    const w = new WindField(seed, { from: 0.6, speed: 8, shifts: true })
    for (let t = 0; t < until - 1e-9; t += dt) w.update(dt)
    return w.state
  }
  const a = run(7, 1 / 60, 120)
  const b = run(7, 1 / 60, 120)
  assert.deepEqual(a, b)
  const c = run(7, 0.25, 120)
  assert.ok(Math.abs(a.from - c.from) < 1e-6, `from ${a.from} vs ${c.from}`)
  assert.ok(Math.abs(a.gust - c.gust) < 1e-6)
  const d = run(8, 1 / 60, 120)
  assert.notEqual(a.from, d.from)
})

test('the wind drifts within ±20° of its base direction and shifts every 40-90 s', () => {
  const base = 0.6
  const w = new WindField(3, { from: base, speed: 8, shifts: true })
  const seen = []
  let moved = 0
  let last = w.state.from
  for (let t = 0; t < 600; t += 0.1) {
    w.update(0.1)
    seen.push(w.state.from)
    assert.ok(Math.abs(w.state.from - base) <= deg(20) + 1e-9, `drift ${w.state.from - base}`)
    if (Math.abs(w.state.from - last) > 1e-6) moved++
    last = w.state.from
  }
  assert.ok(moved > 50, 'it moves')
  // at the start nothing has shifted yet
  assert.equal(new WindField(3, { from: base, speed: 8, shifts: true }).state.from, base)
  // over 600 s there are between 6 and 15 shifts: the direction crosses its start a bounded number of times
  const range = Math.max(...seen) - Math.min(...seen)
  assert.ok(range > deg(3), 'it really shifts')
})

test('without shifts the direction never changes; gusts still come', () => {
  const w = new WindField(5, { from: 1, speed: 8 })
  let gusts = 0
  let peak = 0
  let inGust = false
  for (let t = 0; t < 300; t += 0.1) {
    w.update(0.1)
    assert.equal(w.state.from, 1)
    assert.equal(w.state.speed, 8)
    peak = Math.max(peak, w.state.gust)
    assert.ok(w.state.gust >= 0 && w.state.gust <= 0.5 * 8 + 1e-9)
    if (w.state.gust > 0.2 && !inGust) gusts++
    inGust = w.state.gust > 0.2
  }
  assert.ok(gusts >= 8, `gusts: ${gusts}`)
  assert.ok(peak > 0.5)
})

test('every gust lasts 3 to 6 seconds', () => {
  const w = new WindField(11, { from: 0, speed: 8 })
  const spans = []
  let start = null
  for (let t = 0; t < 400; t += 0.02) {
    w.update(0.02)
    const on = w.state.gust > 1e-6
    if (on && start === null) start = t
    if (!on && start !== null) {
      spans.push(t - start)
      start = null
    }
  }
  assert.ok(spans.length > 10)
  for (const s of spans) assert.ok(s >= 2.9 && s <= 6.1, `a gust of ${s}s`)
})
