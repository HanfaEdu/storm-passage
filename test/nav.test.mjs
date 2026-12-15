import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  compassGoal,
  compassShift,
  formatDistance,
  headingDegrees,
  hullTone,
  knots,
  placeMarker,
  radarPoint,
  wrapAngle,
} from '../src/game/nav.ts'

const box = { left: 50, top: 100, right: 350, bottom: 500 }

test('Heading in degrees wraps and compass shift follows it', () => {
  assert.equal(headingDegrees(0), 0)
  assert.equal(headingDegrees(-Math.PI / 2), 270)
  assert.equal(headingDegrees(Math.PI * 2 + Math.PI / 2), 90)
  assert.equal(compassShift(0, 2), -0)
  assert.ok(Math.abs(compassShift(Math.PI / 2, 2) + 180) < 1e-9)
  assert.ok(Math.abs(compassShift(-Math.PI / 2, 2) + 540) < 1e-9)
})

test('The goal sits on the compass window, clamped at the edges', () => {
  assert.deepEqual(compassGoal(0, 60), { x: 0, clamped: false })
  const half = compassGoal((30 * Math.PI) / 180, 60)
  assert.ok(Math.abs(half.x - 0.5) < 1e-9 && !half.clamped)
  assert.deepEqual(compassGoal(Math.PI, 60), { x: 1, clamped: true })
  assert.deepEqual(compassGoal(-Math.PI / 2, 60), { x: -1, clamped: true })
})

test('Knots and hull tones', () => {
  assert.ok(Math.abs(knots(0.5144 * 10) - 10) < 1e-9)
  assert.equal(hullTone(80), 'ok')
  assert.equal(hullTone(49), 'warn')
  assert.equal(hullTone(24), 'critical')
  assert.ok(Math.abs(Math.abs(wrapAngle(3 * Math.PI)) - Math.PI) < 1e-9)
  assert.ok(Math.abs(wrapAngle(2 * Math.PI + 0.3) - 0.3) < 1e-9)
})

test('A goal inside the safe box keeps its place', () => {
  const m = placeMarker(0, 0, false, 400, 600, box)
  assert.deepEqual([m.x, m.y, m.onScreen], [200, 300, true])
})

test('A goal off to the right becomes an edge arrow pointing right', () => {
  const m = placeMarker(1.8, 0, false, 400, 600, box)
  assert.equal(m.onScreen, false)
  assert.equal(m.x, box.right)
  assert.ok(Math.abs(m.angle - Math.PI / 2) < 1e-9)
  assert.ok(m.y >= box.top && m.y <= box.bottom)
})

test('Edge arrows never leave the box, even for goals behind the camera', () => {
  for (const [nx, ny, behind] of [[0.2, 0.1, true], [-3, 2, false], [0, -4, false], [0, 0, true], [-0.7, -0.9, true]]) {
    const m = placeMarker(nx, ny, behind, 400, 600, box)
    assert.equal(m.onScreen, false)
    assert.ok(m.x >= box.left - 1e-9 && m.x <= box.right + 1e-9, `x ${m.x}`)
    assert.ok(m.y >= box.top - 1e-9 && m.y <= box.bottom + 1e-9, `y ${m.y}`)
  }
})

test('Radar is heading-up: ahead is up, starboard is right, far points are held on the rim', () => {
  // Heading 0 faces -Z.
  const ahead = radarPoint(0, -200, 0, 400)
  assert.ok(Math.abs(ahead.x) < 1e-12 && Math.abs(ahead.y + 0.5) < 1e-12 && !ahead.edge)
  const right = radarPoint(200, 0, 0, 400)
  assert.ok(Math.abs(right.x - 0.5) < 1e-12 && Math.abs(right.y) < 1e-12)
  // Turn to starboard 90°: what was to the right is now dead ahead.
  const turned = radarPoint(200, 0, Math.PI / 2, 400)
  assert.ok(Math.abs(turned.x) < 1e-9 && Math.abs(turned.y + 0.5) < 1e-9)
  const far = radarPoint(0, -2000, 0, 400)
  assert.equal(far.edge, true)
  assert.ok(Math.abs(Math.hypot(far.x, far.y) - 1) < 1e-12)
})

test('Distances read in metres, then kilometres', () => {
  assert.equal(formatDistance(341.6), '342 m')
  assert.equal(formatDistance(1240), '1.2 km')
})
