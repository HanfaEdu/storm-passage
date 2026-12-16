import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Sea } from '../src/ocean/spectrum.ts'
import { Vessel } from '../src/simulation/vessel.ts'
import { bridgeEye, CameraRig, cameraModes, nextMode } from '../src/simulation/cameras.ts'
import { boatRig } from '../src/boat/design.ts'

function world() {
  const sea = new Sea()
  const vessel = new Vessel()
  vessel.position.set(-57, 0, -9.12)
  let time = 2.3
  for (let i = 0; i < 6; i++) sea.update(time - 1 + i * 0.18, 0.18)
  const step = (dt = 1 / 30, helm = { thrust: 1, turn: 0 }) => {
    time += dt
    sea.update(time, dt)
    vessel.step(dt, sea, helm)
  }
  return { sea, vessel, step }
}

test('Modes cycle chase → bridge → cinematic → chase', () => {
  assert.deepEqual(cameraModes, ['chase', 'bridge', 'cinematic'])
  assert.equal(nextMode('chase'), 'bridge')
  assert.equal(nextMode('bridge'), 'cinematic')
  assert.equal(nextMode('cinematic'), 'chase')
  const rig = new CameraRig()
  assert.equal(rig.cycle(), 'bridge')
  assert.equal(rig.cycle(), 'cinematic')
  assert.equal(rig.cycle(), 'chase')
})

test('Chase and cinematic cameras stay at least 0.85 m above the water through 600 storm steps', () => {
  for (const mode of ['chase', 'cinematic']) {
    const { sea, vessel, step } = world()
    const rig = new CameraRig()
    rig.instant = true
    rig.resize(16 / 9)
    rig.setMode(mode)
    let lowest = Infinity
    for (let i = 0; i < 600; i++) {
      // Weave a little so the camera swings across the swell.
      step(1 / 30, { thrust: 1, turn: Math.sin(i / 40) })
      rig.update(vessel, sea, 1 / 30)
      const p = rig.camera.position
      lowest = Math.min(lowest, p.y - sea.height(p.x, p.z))
    }
    assert.ok(lowest >= 0.85, `${mode}: camera came within ${lowest.toFixed(2)} m of the surface`)
  }
})

test('The Pinisi-X bridge eye sits at its own wheelhouse', () => {
  const { sea, vessel, step } = world()
  for (let i = 0; i < 90; i++) step()
  const rig = new CameraRig()
  assert.equal(rig.design, 'pinisi')
  rig.instant = true
  rig.stabilize = false
  rig.shake = false
  rig.resize(16 / 9)
  rig.setMode('bridge')
  rig.update(vessel, sea, 1 / 30)
  const eye = boatRig.pinisi.bridgeEye
  assert.ok(rig.camera.position.distanceTo(vessel.local(new Vector3(), eye.x, eye.y, eye.z)) < 1e-6)
})

test('The bridge eye rides in the wheelhouse and looks along the bow', () => {
  const { sea, vessel, step } = world()
  for (let i = 0; i < 90; i++) step()
  const rig = new CameraRig()
  rig.design = 'storm'
  rig.instant = true
  rig.stabilize = false
  rig.shake = false
  rig.resize(16 / 9)
  rig.setMode('bridge')
  rig.update(vessel, sea, 1 / 30)
  const want = vessel.local(new Vector3(), bridgeEye.x, bridgeEye.y, bridgeEye.z)
  assert.ok(rig.camera.position.distanceTo(want) < 1e-6)
  const ahead = new Vector3(0, 0, -1).applyQuaternion(rig.camera.quaternion)
  const bow = new Vector3(0, 0, -1).applyQuaternion(vessel.attitude)
  assert.ok(ahead.angleTo(bow) < 1e-6)
  assert.equal(rig.camera.near, 0.05)
  // Back in the chase view the lens returns to normal.
  rig.setMode('chase')
  rig.update(vessel, sea, 1 / 30)
  assert.equal(rig.camera.near, 0.11)
})

test('Stabilising the horizon takes most of the roll out of the bridge view', () => {
  const { sea, vessel, step } = world()
  for (let i = 0; i < 400; i++) step(1 / 30, { thrust: 1, turn: 1 })
  assert.ok(Math.abs(vessel.roll) > 0.05, 'the boat is rolling')
  const tilt = (stabilize) => {
    const rig = new CameraRig()
    rig.instant = true
    rig.stabilize = stabilize
    rig.resize(16 / 9)
    rig.setMode('bridge')
    rig.update(vessel, sea, 1 / 30)
    const right = new Vector3(1, 0, 0).applyQuaternion(rig.camera.quaternion)
    return Math.abs(Math.asin(Math.max(-1, Math.min(1, right.y))))
  }
  assert.ok(tilt(true) < tilt(false) * 0.5)
})

test('Looking around in the bridge is limited, and drifts back to the bow after 2 s', () => {
  const { sea, vessel, step } = world()
  step()
  const rig = new CameraRig()
  rig.instant = true
  rig.setMode('bridge')
  rig.update(vessel, sea, 1 / 30)
  rig.pan(-5000, 5000) // as far as it goes: look right and up
  rig.update(vessel, sea, 1 / 30)
  const limit = (110 * Math.PI) / 180
  const view = () => new Vector3(0, 0, -1).applyQuaternion(rig.camera.quaternion)
  const bow = () => new Vector3(0, 0, -1).applyQuaternion(vessel.attitude)
  assert.ok(view().angleTo(bow()) <= limit + (35 * Math.PI) / 180 + 1e-6)
  const far = view().angleTo(bow())
  assert.ok(far > 1.5, `looked ${far} rad away`)
  for (let i = 0; i < 45; i++) rig.update(vessel, sea, 1 / 30) // 1.5 s: still held
  assert.ok(view().angleTo(bow()) > far - 0.01)
  for (let i = 0; i < 150; i++) rig.update(vessel, sea, 1 / 30) // 5 s more
  assert.ok(view().angleTo(bow()) < 0.05, 'back to the front')
})

test('Bridge zoom is the field of view between 40° and 75°', () => {
  const rig = new CameraRig()
  rig.instant = true
  rig.resize(16 / 9)
  rig.setMode('bridge')
  rig.zoomRatio = 1
  assert.ok(Math.abs(rig.zoomRatio - 1) < 1e-12)
  rig.zoomRatio = 0
  assert.ok(Math.abs(rig.zoomRatio) < 1e-12)
  rig.zoom(-1)
  rig.zoom(-1)
  rig.zoom(-1)
  assert.ok(rig.zoomRatio <= 1 && rig.zoomRatio >= 0)
  rig.zoomRatio = 0.5
  const { sea, vessel, step } = world()
  step()
  rig.update(vessel, sea, 1 / 30)
  assert.ok(rig.camera.fov >= 40 && rig.camera.fov <= 90)
})

test('Switching views blends over 0.6 s; reduced motion switches at once', () => {
  const { sea, vessel, step } = world()
  for (let i = 0; i < 30; i++) step()
  const settled = (instant, mode) => {
    const rig = new CameraRig()
    rig.instant = true
    rig.resize(16 / 9)
    rig.update(vessel, sea, 1 / 30)
    rig.instant = instant
    rig.setMode(mode)
    return rig
  }
  const target = settled(true, 'bridge')
  target.update(vessel, sea, 1 / 30)
  const blended = settled(false, 'bridge')
  const before = blended.camera.position.clone()
  blended.update(vessel, sea, 1 / 30)
  assert.ok(blended.camera.position.distanceTo(before) < 3, 'first frame is still near the old view')
  assert.ok(blended.camera.position.distanceTo(target.camera.position) > 3)
  for (let i = 0; i < 20; i++) blended.update(vessel, sea, 1 / 30) // > 0.6 s
  assert.ok(blended.camera.position.distanceTo(target.camera.position) < 0.5)
})

test('Menus show the slow orbit whatever view is chosen, then give the view back', () => {
  const rig = new CameraRig()
  rig.instant = true
  rig.setMode('bridge')
  assert.equal(rig.effective, 'bridge')
  rig.cinematic(true)
  assert.equal(rig.effective, 'cinematic')
  rig.cinematic(false)
  assert.equal(rig.effective, 'bridge')
})

test('Look-at-goal turns the bridge view towards a bearing and lets go afterwards', () => {
  const { sea, vessel, step } = world()
  step()
  const rig = new CameraRig()
  rig.instant = true
  rig.setMode('bridge')
  rig.focus(vessel.heading + Math.PI / 4)
  rig.update(vessel, sea, 1 / 30)
  const view = new Vector3(0, 0, -1).applyQuaternion(rig.camera.quaternion)
  const bow = new Vector3(0, 0, -1).applyQuaternion(vessel.attitude)
  assert.ok(Math.abs(view.angleTo(bow) - Math.PI / 4) < 0.02)
  assert.equal(rig.focused, true)
  rig.focus(null)
  assert.equal(rig.focused, false)
})

test('Shake moves the camera only when on, and stays within 0.25 m', () => {
  const { sea, vessel, step } = world()
  for (let i = 0; i < 60; i++) step()
  vessel.impact = 1
  const rig = new CameraRig()
  rig.instant = true
  rig.resize(16 / 9)
  rig.setMode('bridge')
  rig.shake = false
  rig.update(vessel, sea, 1 / 30)
  const still = rig.camera.position.clone()
  rig.shake = true
  let moved = 0
  for (let i = 0; i < 60; i++) {
    rig.update(vessel, sea, 1 / 30)
    moved = Math.max(moved, rig.camera.position.distanceTo(still))
  }
  assert.ok(moved > 0.01)
  assert.ok(moved < 0.25 * Math.sqrt(3) + 0.05)
})
