import assert from 'node:assert/strict'
import test from 'node:test'
import { diveHelm, startDive, stepDive, diveSpeed } from '../src/dive/dive.ts'

test('the dive stick: sideways turns, up climbs, down descends, centre holds the depth', () => {
  assert.deepEqual(
    { v: diveHelm({ x: 0, y: 0 }, 3).vertical, t: diveHelm({ x: 0, y: 0 }, 3).turn },
    { v: 0, t: 0 },
  )
  assert.equal(diveHelm({ x: 0, y: 1 }, 3).vertical, 1)
  assert.equal(diveHelm({ x: 0, y: -1 }, 3).vertical, -1)
  assert.equal(diveHelm({ x: 0.5, y: 0 }, 3).turn, 0.5)
  assert.equal(diveHelm({ x: -1, y: 0 }, 3).turn, -1)
})

test('the stick up or down never means forward: the speed comes from the lever alone', () => {
  for (const y of [-1, -0.5, 0, 0.5, 1]) assert.equal(diveHelm({ x: 0, y }, 2).forward, 0.5, `y=${y}`)
  assert.equal(diveHelm({ x: 1, y: 1 }, 0).forward, 0)
})

test('the lever notch gives the forward fraction: still 0, slow 0.2, medium 0.5, fast 1', () => {
  const got = [0, 1, 2, 3].map((n) => diveHelm({ x: 0, y: 0 }, n).forward)
  ;[0, 0.2, 0.5, 1].forEach((want, i) => assert.ok(Math.abs(got[i] - want) < 1e-9, `notch ${i}: ${got[i]}`))
})

test('out-of-range sticks are clamped', () => {
  const h = diveHelm({ x: 4, y: -9 }, 3)
  assert.equal(h.turn, 1)
  assert.equal(h.vertical, -1)
})

test('a boat at the still notch hovers: no forward travel, depth held when the stick is let go', () => {
  const d = startDive(0, -10)
  const helm = diveHelm({ x: 0, y: 0 }, 0)
  for (let i = 0; i < 100; i++) stepDive(d, helm, 0.05)
  assert.ok(Math.abs(d.x) < 1e-9 && Math.abs(d.z) < 1e-9, `moved to ${d.x},${d.z}`)
  assert.equal(d.y, -10)
})

test('slow, medium and fast cover the distance their speed says', () => {
  for (const [notch, speed] of [[1, 1.2], [2, 3], [3, 6]]) {
    const d = startDive(0, -10)
    const helm = diveHelm({ x: 0, y: 0 }, notch)
    for (let i = 0; i < 20; i++) stepDive(d, helm, 0.05)
    assert.ok(Math.abs(-d.z - speed) < 0.05, `notch ${notch}: ${-d.z} m in 1 s, expected ${speed}`)
  }
})

test('without a forward value the old cruise still applies (older tests and the autopilot)', () => {
  const d = startDive(0, -10)
  for (let i = 0; i < 20; i++) stepDive(d, { thrust: 0, turn: 0 }, 0.05)
  assert.ok(Math.abs(-d.z - diveSpeed.cruise) < 0.05)
})

test('photo and census calm caps the speed but never raises it', () => {
  const slow = startDive(0, -10)
  for (let i = 0; i < 20; i++) stepDive(slow, diveHelm({ x: 0, y: 0 }, 1), 0.05, false, undefined, true)
  assert.ok(Math.abs(-slow.z - 1.2) < 0.05, 'slow stays slow')
  const fast = startDive(0, -10)
  for (let i = 0; i < 20; i++) stepDive(fast, diveHelm({ x: 0, y: 0 }, 3), 0.05, false, undefined, true)
  assert.ok(Math.abs(-fast.z - diveSpeed.calm) < 0.05, 'fast is held to the calm pace')
})

test('steering and climbing both work while rising (the lever still sets the speed)', () => {
  const d = startDive(0, -20)
  for (let i = 0; i < 20; i++) stepDive(d, diveHelm({ x: 1, y: 0 }, 2), 0.05, true)
  assert.ok(d.heading > 0.5)
  assert.ok(d.y > -20, 'rises')
})

test('the speed the boat actually made is recorded for scaring animals', () => {
  const d = startDive(0, -10)
  stepDive(d, diveHelm({ x: 0, y: 0 }, 2), 0.05)
  assert.ok(Math.abs(d.speed - 3) < 1e-9)
  stepDive(d, diveHelm({ x: 0, y: 0 }, 0), 0.05)
  assert.equal(d.speed, 0)
})

test('13A: the look-down button puts the dive camera at a 45 degree view of the boat', async () => {
  const { DiveCamera } = await import('../src/dive/dive-camera.ts')
  const cam = new DiveCamera()
  cam.yaw = 1
  cam.lookDown()
  assert.equal(cam.yaw, 0)
  const pose = cam.pose({ x: 0, y: -20, z: 0, heading: 0 })
  const rise = pose.eye.y - -20
  const run = Math.hypot(pose.eye.x, pose.eye.z)
  assert.ok(Math.abs(Math.atan2(rise, run) - Math.PI / 4) < 0.02, `elevation ${Math.atan2(rise, run)}`)
})
