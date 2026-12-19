import test from 'node:test'
import assert from 'node:assert/strict'
import { DiveController, depthMeters, maxDiveSpeed, transformSeconds } from '../src/dive/dive.ts'

const ok = { speed: 0, allowed: true }

test('a dive needs a slow boat and a mission or free roam that allows it', () => {
  const d = new DiveController()
  assert.equal(d.blocked({ speed: maxDiveSpeed, allowed: true }), 'speed')
  assert.equal(d.blocked({ speed: -maxDiveSpeed - 1, allowed: true }), 'speed')
  assert.equal(d.blocked({ speed: 0, allowed: false }), 'mission')
  assert.equal(d.blocked({ speed: maxDiveSpeed - 0.1, allowed: true }), null)
  assert.equal(d.toggle({ speed: 5, allowed: true }), 'speed')
  assert.equal(d.phase, 'surface')
})

test('the full cycle: closing, under, rising, opening, surface', () => {
  const d = new DiveController()
  assert.equal(d.action, 'dive')
  assert.equal(d.toggle(ok), 'dive')
  assert.equal(d.phase, 'closing')
  assert.equal(d.action, null, 'busy while changing shape')
  assert.equal(d.toggle(ok), 'busy')
  d.update(transformSeconds / 2)
  assert.ok(d.amount > 0.45 && d.amount < 0.55)
  assert.equal(d.phase, 'closing')
  d.update(transformSeconds)
  assert.equal(d.phase, 'under')
  assert.equal(d.amount, 1)
  assert.ok(d.submerged)
  assert.equal(d.action, 'surface')
  assert.equal(d.toggle(ok), 'surface')
  assert.equal(d.phase, 'rising')
  assert.ok(d.submerged)
  d.surfaced()
  assert.equal(d.phase, 'opening')
  assert.ok(!d.submerged)
  d.update(transformSeconds + 1)
  assert.equal(d.phase, 'surface')
  assert.equal(d.amount, 0)
})

test('surfaced() outside the rising phase does nothing', () => {
  const d = new DiveController()
  d.surfaced()
  assert.equal(d.phase, 'surface')
  d.toggle(ok)
  d.surfaced()
  assert.equal(d.phase, 'closing')
})

test('reduced motion changes shape at once', () => {
  const d = new DiveController()
  d.reduced = true
  assert.equal(d.toggle(ok), 'dive')
  assert.equal(d.phase, 'under')
  assert.equal(d.amount, 1)
  d.toggle(ok)
  d.surfaced()
  assert.equal(d.phase, 'surface')
  assert.equal(d.amount, 0)
})

test('ten dives and surfacings return to exactly the same state', () => {
  const d = new DiveController()
  for (let i = 0; i < 10; i++) {
    assert.equal(d.toggle(ok), 'dive')
    for (let t = 0; t < 60 && d.phase === 'closing'; t++) d.update(0.1)
    assert.equal(d.phase, 'under')
    d.toggle(ok)
    d.surfaced()
    for (let t = 0; t < 60 && d.phase === 'opening'; t++) d.update(0.1)
    assert.equal(d.phase, 'surface')
    assert.equal(d.amount, 0)
  }
})

test('reset goes straight back to the surface', () => {
  const d = new DiveController()
  d.toggle(ok)
  d.update(1)
  d.reset()
  assert.equal(d.phase, 'surface')
  assert.equal(d.amount, 0)
})

test('depth is shown in whole metres and never negative', () => {
  assert.equal(depthMeters(-12.4), 12)
  assert.equal(depthMeters(-12.6), 13)
  assert.equal(depthMeters(1.5), 0)
})

import { autopilot, diveLimits, startDive, stepDive, surfaceDepth, whaleDistance } from '../src/dive/dive.ts'

test('a dive that steers towards the whale reaches it from any starting heading', () => {
  for (const heading of [0, 1, 2.5, -1.7, 4]) {
    const d = startDive(heading)
    let near = 0
    for (let t = 0; t < 90 && near < 1.5; t += 0.05) {
      stepDive(d, autopilot(d), 0.05)
      near = whaleDistance(d) < 14 ? near + 0.05 : 0
    }
    assert.ok(near >= 1.5, `heading ${heading}: whale distance ${whaleDistance(d).toFixed(1)}`)
  }
})

test('the boat never touches the whale and stays between the surface and the floor', () => {
  const d = startDive(0)
  for (let t = 0; t < 120; t += 0.05) {
    stepDive(d, autopilot(d), 0.05)
    assert.ok(whaleDistance(d) > 6, `too close: ${whaleDistance(d)}`)
    assert.ok(d.y <= diveLimits.top && d.y >= diveLimits.bottom)
  }
})

test('a rising boat reaches the surface depth and reports it', () => {
  const d = startDive(0, -20)
  let surfaced = false
  for (let t = 0; t < 10 && !surfaced; t += 0.1) surfaced = stepDive(d, { thrust: -1, turn: 1 }, 0.1, true)
  assert.ok(surfaced)
  assert.ok(-d.y <= surfaceDepth)
  assert.ok(d.heading > 0.5, 'the helm still turns the boat while it rises (13-0)')
})

test('without steering the boat only goes straight ahead and the whale keeps circling', () => {
  const d = startDive(1)
  const a0 = d.whaleAngle
  stepDive(d, { thrust: 0, turn: 0 }, 1)
  assert.ok(d.whaleAngle > a0)
  assert.ok(Math.abs(d.x - Math.sin(1) * 6) < 1e-9)
})
