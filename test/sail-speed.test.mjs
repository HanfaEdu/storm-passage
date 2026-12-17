import test from 'node:test'
import assert from 'node:assert/strict'
import { Vessel, cruiseOpening } from '../src/simulation/vessel.ts'
import { sailMax, sailPush, windRef } from '../src/simulation/wind.ts'

// A sea that is flat, so only the throttle and the drag decide the pace.
const flat = { height: () => 0, rogue: undefined }
const deg = (d) => (d * Math.PI) / 180

function settle(drive, thrust = 0, seconds = 90) {
  const v = new Vessel()
  const helm = { thrust, turn: 0 }
  for (let t = 0; t < seconds; t += 0.05) v.step(0.05, flat, helm, drive)
  return v
}

test('a fully open sail on a beam reach in moderate wind is 1.15 times the old cruise pace', () => {
  const cruise = settle(undefined).speed
  const wind = { from: deg(90), speed: windRef, gust: 0 }
  const push = sailPush(wind, 0)
  assert.equal(push.zone, 'beam')
  const full = settle({ mode: 'sail', push: push.push, luff: push.luff }, 1).speed
  assert.ok(Math.abs(full / cruise - 1.15) < 0.04, `ratio ${full / cruise}`)
  assert.ok(Math.abs(push.push - sailMax) < 1e-9)
})

test('with the throttle untouched the sail is opened to the cruise pace', () => {
  const wind = { from: deg(90), speed: windRef, gust: 0 }
  const push = sailPush(wind, 0)
  const cruise = settle(undefined).speed
  const idle = settle({ mode: 'sail', push: push.push, luff: push.luff }).speed
  assert.ok(Math.abs(idle / cruise - 1) < 0.06, `ratio ${idle / cruise}`)
  assert.ok(cruiseOpening > 0 && cruiseOpening < 1)
})

test('head to wind the boat loses way; the engine does not care', () => {
  const wind = { from: 0, speed: windRef, gust: 0 }
  const push = sailPush(wind, 0)
  assert.equal(push.zone, 'luff')
  const stuck = settle({ mode: 'sail', push: push.push, luff: push.luff }, 1, 120)
  assert.ok(stuck.speed < 4, `still doing ${stuck.speed}`)
  assert.ok(stuck.sailLuff > 0.9)
  const engine = settle({ mode: 'engine', push: 0, luff: 1 }, 1)
  assert.ok(engine.speed > 18)
  assert.equal(engine.engineLoad, 1)
  assert.equal(engine.sailFill, null)
})

test('with no wind nothing changes', () => {
  const a = settle(undefined, 0.8)
  const b = settle(undefined, 0.8)
  assert.equal(a.speed, b.speed)
  assert.equal(a.sailFill, null)
  assert.equal(a.engineLoad, 0)
})

test('pulling back under sail still brakes, and furling the sail lets the boat coast to a stop', () => {
  const wind = { from: deg(90), speed: windRef, gust: 0 }
  const push = sailPush(wind, 0)
  const drive = { mode: 'sail', push: push.push, luff: push.luff }
  const v = new Vessel()
  for (let t = 0; t < 40; t += 0.05) v.step(0.05, flat, { thrust: 1, turn: 0 }, drive)
  const fast = v.speed
  for (let t = 0; t < 40; t += 0.05) v.step(0.05, flat, { thrust: -1, turn: 0 }, drive)
  assert.ok(v.speed < fast * 0.2, `braking ${v.speed}`)
  const w = new Vessel()
  for (let t = 0; t < 30; t += 0.05) w.step(0.05, flat, { thrust: 1, turn: 0 }, drive)
  for (let t = 0; t < 80; t += 0.05) w.step(0.05, flat, { thrust: 0.0001, turn: 0 }, drive)
  assert.ok(w.speed < 3, `coasting ${w.speed}`)
})
