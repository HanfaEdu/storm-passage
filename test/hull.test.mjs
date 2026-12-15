import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sea } from '../src/ocean/spectrum.ts'
import { Vessel } from '../src/simulation/vessel.ts'
import { Hull, hullRules } from '../src/game/hull.ts'

const calm = { slam: 0, roll: 0, speed: 1, crest: false }

test('Slams above the threshold wear the hull; lighter ones do not', () => {
  const hull = new Hull()
  hull.update(1, { ...calm, slam: 0.3 })
  assert.equal(hull.value, 100)
  hull.update(1, { ...calm, slam: 0.6 })
  assert.ok(Math.abs(hull.value - (100 - (0.6 - hullRules.slamThreshold) * hullRules.slamRate)) < 1e-9)
})

test('A hard slam adds a single hit, then waits before it can hit again', () => {
  const hull = new Hull()
  hull.update(0.1, { ...calm, slam: 0.9 })
  const first = hull.value
  assert.ok(100 - first >= hullRules.spikeDamage)
  hull.update(0.1, { ...calm, slam: 0.9 })
  assert.ok(first - hull.value < hullRules.spikeDamage, 'debounced')
  for (let i = 0; i < 10; i++) hull.update(0.1, calm)
  const before = hull.value
  hull.update(0.1, { ...calm, slam: 0.9 })
  assert.ok(before - hull.value >= hullRules.spikeDamage)
})

test('A rogue crest on the beam costs more than a head-on one, and only once per crossing', () => {
  const hull = new Hull()
  hull.update(0.1, { ...calm, speed: 12, crest: true, roll: 0.3 })
  assert.equal(hull.value, 100)
  hull.update(0.1, { ...calm, speed: 12, crest: true, roll: 0.7 })
  assert.equal(hull.value, 100 - hullRules.beamDamage)
  hull.update(0.1, { ...calm, speed: 12, crest: true, roll: -0.7 })
  assert.equal(hull.value, 100 - hullRules.beamDamage)
})

test('Repairs need slow speed and a quiet spell; any slam stops them', () => {
  const hull = new Hull()
  hull.value = 50
  for (let i = 0; i < 100; i++) hull.update(0.1, calm) // 10 s: quiet for >5 s, so repairing
  assert.ok(hull.value > 50)
  const mended = hull.value
  // Fast sailing: no repair.
  for (let i = 0; i < 100; i++) hull.update(0.1, { ...calm, speed: 12 })
  assert.equal(hull.value, mended)
  // A small slam right now interrupts the repair for the next 5 seconds.
  hull.update(0.1, { ...calm, slam: 0.2 })
  for (let i = 0; i < 40; i++) hull.update(0.1, calm)
  assert.equal(hull.value, mended)
  for (let i = 0; i < 40; i++) hull.update(0.1, calm)
  assert.ok(hull.value > mended)
  hull.value = 99.9
  for (let i = 0; i < 200; i++) hull.update(0.1, calm)
  assert.equal(hull.value, 100)
})

test('Calibration: two minutes at full throttle straight ahead hurts, but does not sink the boat', () => {
  const sea = new Sea()
  const vessel = new Vessel()
  const hull = new Hull()
  vessel.position.set(-57, 0, -9.12)
  const dt = 1 / 30
  let time = 2.3
  for (let i = 0; i < 6; i++) sea.update(time - 1 + i * 0.18, 0.18)
  let lowest = 100
  for (let i = 0; i < 120 / dt; i++) {
    time += dt
    sea.update(time, dt)
    vessel.step(dt, sea, { thrust: 1, turn: 0 })
    hull.update(dt, { slam: vessel.slam, roll: vessel.roll, speed: vessel.speed, crest: false })
    lowest = Math.min(lowest, hull.value)
  }
  assert.ok(hull.value > 0 && lowest > 0, `hull ${hull.value}`)
  assert.ok(hull.value < 90, `hull only dropped to ${hull.value}`)
})
