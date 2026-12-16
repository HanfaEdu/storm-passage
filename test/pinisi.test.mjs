import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import {
  deckY,
  hullBounds,
  masts,
  pinisiHull,
  pinisiLamps,
  pinisiMast,
  pinisiPennant,
  pinisiPods,
  pinisiRigging,
  pinisiSails,
  sheer,
  triangles,
} from '../src/boat/pinisi-geometry.ts'
import { boatDesigns, boatRig, isBoatDesign } from '../src/boat/design.ts'
import { defaults, sanitize } from '../src/game/settings.ts'

const box = (g) => new Box3().setFromBufferAttribute(g.getAttribute('position'))

test('the Pinisi-X hull keeps the Storm Boat envelope the buoyancy probes were calibrated for', () => {
  const b = box(pinisiHull())
  // Keel to stern: the hull proper stays inside z -6.76..+6.26 (the stem post and bowsprit may reach past the bow).
  assert.ok(b.max.z <= hullBounds.stern + 0.1, `stern ${b.max.z}`)
  assert.ok(b.max.z >= hullBounds.stern - 0.1)
  assert.ok(b.min.x >= -2.25 && b.max.x <= 2.25, `beam ${b.min.x}..${b.max.x}`)
  assert.ok(b.min.y >= -1.9, `draft ${b.min.y}`)
})

test('the hull alone stays well inside the triangle budget (one draw call)', () => {
  const hull = pinisiHull()
  assert.ok(triangles(hull) <= 25000, `hull triangles ${triangles(hull)}`)
  assert.ok(triangles(hull) > 2000)
})

test('every mesh together, sails and rigging included, stays under 25,000 triangles', () => {
  const { mastSails, jib } = pinisiSails()
  const all = [
    pinisiHull(),
    pinisiLamps(),
    pinisiPods(),
    pinisiRigging(),
    jib,
    ...masts.flatMap((m, i) => [pinisiMast(m), mastSails[i].main, mastSails[i].top]),
    pinisiPennant(masts[0].height),
  ]
  assert.ok(triangles(...all) <= 25000, `total ${triangles(...all)}`)
})

test('there are five sails: a main and a topsail per mast plus a jib', () => {
  const { mastSails, jib } = pinisiSails()
  assert.equal(mastSails.length, 2)
  assert.ok(jib)
  assert.ok(masts[0].height > masts[1].height, 'the foremast is taller')
})

test('sails carry billow data and only the mainsails have solar cells', () => {
  const { mastSails } = pinisiSails()
  for (const s of mastSails) {
    assert.ok(s.main.getAttribute('bulge').count > 0)
    assert.ok(s.main.getAttribute('solar').getX(0) === 1)
    assert.ok(s.top.getAttribute('solar').getX(0) === 0)
  }
})

test('the sheer rises at the bow and the stern, and masts stand clear of the wheelhouse', () => {
  assert.ok(sheer(-6.76) > sheer(0) + 1)
  assert.ok(sheer(6.26) > sheer(0) + 0.5)
  const eye = boatRig.pinisi.bridgeEye
  // The eye is ahead of the wheelhouse windscreen (z ≈ 2.75) and behind both masts.
  assert.ok(eye.z > masts[1].z + 2)
  assert.ok(eye.y > deckY + 1)
})

test('folded masts telescope shorter than the wheelhouse front so they do not pierce it', () => {
  for (const m of masts) {
    const tip = m.z + m.height * m.folded
    assert.ok(tip < 2.9, `mast at ${m.z} folds to z ${tip}`)
  }
})

test('boat designs are validated and stored in settings', () => {
  assert.deepEqual(boatDesigns, ['pinisi', 'storm'])
  assert.ok(isBoatDesign('storm'))
  assert.ok(!isBoatDesign('ferry'))
  assert.equal(defaults.boat, 'pinisi')
  assert.equal(sanitize({}).boat, 'pinisi')
  assert.equal(sanitize({ boat: 'storm' }).boat, 'storm')
  assert.equal(sanitize({ boat: 'raft' }).boat, 'pinisi')
})
