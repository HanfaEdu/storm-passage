import test from 'node:test'
import assert from 'node:assert/strict'
import { Power, engineDrain, solarRate } from '../src/simulation/power.ts'

test('a full engine drains the battery in about 90 seconds', () => {
  const p = new Power()
  p.setMode('engine')
  let t = 0
  while (p.mode === 'engine' && t < 200) {
    p.update(0.1, { load: 1, calm: 1 })
    t += 0.1
  }
  assert.ok(t > 88 && t < 92, `ran for ${t}s`)
  assert.equal(p.mode, 'sail')
  assert.equal(p.battery, 0)
})

test('the battery stops at 0 and at 100%', () => {
  const p = new Power(0.05)
  assert.equal(p.setMode('engine'), true)
  assert.equal(p.update(10, { load: 1, calm: 1 }), 'empty')
  assert.equal(p.battery, 0)
  assert.equal(p.update(1, { load: 1, calm: 1 }), null)
  assert.equal(p.battery > 0, true, 'the sail charges it again')
  const full = new Power(0.999)
  for (let i = 0; i < 100; i++) full.update(1, { load: 0, calm: 1 })
  assert.equal(full.battery, 1)
})

test('solar charge: +0.4%/s in calm weather, +0.1%/s in a storm, none under the engine', () => {
  assert.ok(Math.abs(solarRate(1) - 0.004) < 1e-9)
  assert.ok(Math.abs(solarRate(0) - 0.001) < 1e-9)
  assert.ok(solarRate(0.5) > solarRate(0) && solarRate(0.5) < solarRate(1))
  const sail = new Power(0.5)
  sail.update(10, { load: 0, calm: 1 })
  assert.ok(Math.abs(sail.battery - 0.54) < 1e-9)
  assert.equal(sail.charging, true)
  const storm = new Power(0.5)
  storm.update(10, { load: 0, calm: 0 })
  assert.ok(Math.abs(storm.battery - 0.51) < 1e-9)
  const engine = new Power(0.5)
  engine.setMode('engine')
  engine.update(1, { load: 0, calm: 1 })
  assert.equal(engine.battery, 0.5, 'idling under the engine neither charges nor drains')
  assert.equal(engine.charging, false)
})

test('engine drain follows the throttle', () => {
  const half = new Power(1)
  half.setMode('engine')
  half.update(10, { load: 0.5, calm: 1 })
  assert.ok(Math.abs(half.battery - (1 - 5 * engineDrain)) < 1e-9)
  const back = new Power(1)
  back.setMode('engine')
  back.update(10, { load: -1, calm: 1 })
  assert.equal(back.battery, 1, 'reversing is not charged extra')
})

test('switching modes', () => {
  const p = new Power(1)
  assert.equal(p.mode, 'sail', 'the sail is the default')
  assert.equal(p.toggle(), 'engine')
  assert.equal(p.toggle(), 'sail')
  const flat = new Power(0)
  assert.equal(flat.setMode('engine'), false, 'a flat battery cannot start the engine')
  assert.equal(flat.mode, 'sail')
  assert.equal(flat.toggle(), 'sail')
})

test('restart keeps at least half a battery', () => {
  const p = new Power(0.1)
  p.restart(0.5)
  assert.equal(p.battery, 0.5)
  assert.equal(p.mode, 'sail')
  const q = new Power(0.9)
  q.restart(0.5)
  assert.equal(q.battery, 0.9)
})
