import assert from 'node:assert/strict'
import test from 'node:test'
import { actionFor, quiet } from '../src/simulation/action.ts'

const idle = { ...quiet }

test('with nothing going on the big button is the horn', () => {
  assert.equal(actionFor(idle), 'horn')
})

test('priority: answer a gate, then dive or surface, then photo, sonar, power, horn', () => {
  const all = { gateReady: true, diveWanted: true, submerged: false, biotaInRange: true, sonar: true, boosts: 2 }
  assert.equal(actionFor({ ...idle, ...all }), 'answer')
  assert.equal(actionFor({ ...idle, ...all, gateReady: false }), 'dive')
  assert.equal(actionFor({ ...idle, ...all, gateReady: false, diveWanted: false }), 'photo')
  assert.equal(actionFor({ ...idle, ...all, gateReady: false, diveWanted: false, biotaInRange: false }), 'sonar')
  assert.equal(actionFor({ ...idle, boosts: 2 }), 'boost')
  assert.equal(actionFor({ ...idle, boosts: 0 }), 'horn')
})

test('under water the button brings the boat up, unless an animal is in range for a photo', () => {
  assert.equal(actionFor({ ...idle, submerged: true }), 'surface')
  assert.equal(actionFor({ ...idle, submerged: true, biotaInRange: true }), 'photo')
  assert.equal(actionFor({ ...idle, submerged: true, biotaInRange: true, photoMode: true }), 'surface', 'already in photo mode: the shutter has its own button')
  assert.equal(actionFor({ ...idle, submerged: true, rising: true }), 'surface')
})

test('a gate can only be answered at the surface', () => {
  assert.equal(actionFor({ ...idle, submerged: true, gateReady: true }), 'surface')
})

test('an unreachable dive (too fast, mission without a dive) does not take the button', () => {
  assert.equal(actionFor({ ...idle, diveWanted: false, boosts: 1 }), 'boost')
})
