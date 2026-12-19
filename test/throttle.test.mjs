import assert from 'node:assert/strict'
import test from 'node:test'
import {
  defaultNotch,
  leverHelm,
  notchCount,
  notchFromY,
  notchTable,
  stepNotch,
  steerSpring,
  thrustOf,
  Lever,
} from '../src/simulation/throttle.ts'

test('the engine lever has five notches: reverse, stop, slow, medium, full', () => {
  assert.equal(notchCount('engine'), 5)
  const t = notchTable.engine.map((n) => n.thrust)
  assert.deepEqual(t, [...t].sort((a, b) => a - b), 'thrust rises with the notch')
  assert.ok(t[0] < 0, 'the lowest notch is reverse')
  assert.equal(t[1], 0, 'the second notch is stop')
  assert.equal(t[4], 1, 'the top notch is full')
})

test('under sail the notches open the sail: furled, 1/4, 1/2, 3/4, full', () => {
  assert.deepEqual(notchTable.sail.map((n) => n.thrust), [0, 0.25, 0.5, 0.75, 1])
  assert.equal(thrustOf(0, 'sail'), 0)
  assert.equal(thrustOf(4, 'sail'), 1)
})

test('under water the speed lever has four notches: still, slow, medium, fast (0, 1.2, 3, 6 m/s)', () => {
  assert.equal(notchCount('dive'), 4)
  assert.deepEqual(notchTable.dive.map((n) => n.speed), [0, 1.2, 3, 6])
  assert.equal(notchTable.dive[3].thrust, 1, 'fast is the old cruise')
  assert.equal(notchTable.dive[0].thrust, 0, 'still does not move forward')
})

test('stepNotch moves one notch and stops at the ends', () => {
  assert.equal(stepNotch(2, 1, 5), 3)
  assert.equal(stepNotch(2, -1, 5), 1)
  assert.equal(stepNotch(4, 1, 5), 4)
  assert.equal(stepNotch(0, -1, 5), 0)
  assert.equal(stepNotch(1, 1, 4), 2)
  assert.equal(stepNotch(3, 1, 4), 3)
})

test('notchFromY: the top of the track is the highest notch, the bottom the lowest', () => {
  assert.equal(notchFromY(0, 200, 5), 4)
  assert.equal(notchFromY(200, 200, 5), 0)
  assert.equal(notchFromY(100, 200, 5), 2)
  assert.equal(notchFromY(-50, 200, 5), 4, 'above the track clamps')
  assert.equal(notchFromY(900, 200, 5), 0, 'below the track clamps')
  assert.equal(notchFromY(0, 200, 4), 3)
  assert.equal(notchFromY(200, 200, 4), 0)
  // every notch is reachable and in order
  const seen = []
  for (let y = 0; y <= 200; y += 5) seen.push(notchFromY(y, 200, 5))
  assert.deepEqual([...new Set(seen)], [4, 3, 2, 1, 0])
})

test('letting go of the lever does not change the thrust', () => {
  const lever = new Lever('engine')
  lever.grab(0, 200)
  const held = lever.thrust()
  assert.equal(held, 1)
  lever.release()
  assert.equal(lever.thrust(), held)
  lever.grab(100, 200)
  lever.release()
  assert.equal(lever.thrust(), thrustOf(2, 'engine'))
})

test('tapping above or below the lever steps one notch', () => {
  const lever = new Lever('engine')
  lever.notch = 2
  lever.tap(-1)
  assert.equal(lever.notch, 1)
  lever.tap(1)
  lever.tap(1)
  assert.equal(lever.notch, 3)
})

test('a full turn does not take thrust away', () => {
  for (const mode of ['engine', 'sail']) {
    for (let notch = 0; notch < 5; notch++) {
      const straight = leverHelm(notch, 0, mode)
      const hard = leverHelm(notch, 1, mode)
      assert.equal(hard.thrust, straight.thrust, `${mode} ${notch}`)
      assert.equal(hard.turn, 1)
    }
  }
})

test('the lever helm marks the throttle as manual, so the boat stops only at Stop', () => {
  assert.equal(leverHelm(1, 0, 'engine').thrust, 0)
  assert.equal(leverHelm(1, 0, 'engine').manual, true)
})

test('the lever keeps its notch when the mode changes only as far as the new mode has notches', () => {
  const lever = new Lever('engine')
  lever.notch = 4
  lever.setMode('dive')
  assert.equal(lever.notch, defaultNotch.dive)
  lever.notch = 3
  lever.setMode('engine')
  assert.equal(lever.notch, defaultNotch.engine)
})

test('steerSpring: the rudder returns to centre in 0.25 s once the finger is gone, and holds while it is down', () => {
  assert.equal(steerSpring(1, 0.1, true), 1)
  assert.ok(Math.abs(steerSpring(1, 0.125, false) - 0.5) < 1e-9)
  assert.equal(steerSpring(1, 0.25, false), 0)
  assert.equal(steerSpring(-1, 0.5, false), 0)
  assert.ok(Math.abs(steerSpring(-0.4, 0.05, false) + 0.2) < 1e-9)
  assert.equal(steerSpring(0, 0.1, false), 0)
})
