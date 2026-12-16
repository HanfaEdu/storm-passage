import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  altAz,
  brightness,
  celestial,
  crux,
  faintStars,
  horizonVector,
  lines,
  observer,
  orionBelt,
  siderealTime,
  sky,
  skyMatrix,
  starById,
  stars,
  toWorld,
} from '../src/atmosphere/stars.ts'
import { clearingSeconds, Weather, wantedCalm } from '../src/atmosphere/weather.ts'

const at = (id, lst) => {
  const s = starById.get(id)
  return altAz(horizonVector(s.ra, s.dec, lst, observer.latitude))
}

test('Star catalog: at least 60 unique, plausible entries', () => {
  assert.ok(stars.length >= 60)
  assert.equal(new Set(stars.map((s) => s.id)).size, stars.length)
  for (const s of stars) {
    assert.ok(s.ra >= 0 && s.ra < 24, s.id)
    assert.ok(s.dec >= -90 && s.dec <= 90, s.id)
    assert.ok(s.mag > -2 && s.mag < 6, s.id)
  }
  for (const [a, b] of lines) assert.ok(starById.has(a) && starById.has(b), `${a}-${b}`)
  for (const id of [crux.top, crux.bottom, ...crux.arms, ...orionBelt]) assert.ok(starById.has(id), id)
})

test('horizonVector is a unit vector; the zenith star sits at the zenith', () => {
  for (const [ra, dec, lst] of [[0, 0, 9.5], [12, -60, 10], [20, 40, 3]]) {
    const v = horizonVector(ra, dec, lst, -5)
    assert.ok(Math.abs(Math.hypot(v.east, v.north, v.up) - 1) < 1e-12)
  }
  const z = altAz(horizonVector(9.5, -5, 9.5, -5))
  assert.ok(Math.abs(z.alt - 90) < 1e-9)
})

test('The south celestial pole stands as high as the latitude is south, due south', () => {
  const { alt, az } = altAz(horizonVector(0, -90, 9.5, observer.latitude))
  assert.ok(Math.abs(alt - 5) < 1e-9)
  assert.ok(Math.abs(az - 180) < 1e-6)
})

test('Crux and Orion are above the horizon for the whole turning of the sky', () => {
  for (const lst of [sky.start, (sky.start + sky.end) / 2, sky.end]) {
    for (const id of [crux.top, crux.bottom, ...crux.arms]) assert.ok(at(id, lst).alt > 15, `${id} at ${lst}`)
  }
  for (const id of orionBelt) assert.ok(at(id, sky.start).alt > 15, id)
  // The Southern Cross is in the south-south-east at the start.
  const gacrux = at(crux.top, sky.start)
  assert.ok(gacrux.az > 130 && gacrux.az < 190, `az ${gacrux.az}`)
})

test('The pointer rule: the long axis of Crux extended 4.5 lengths past the foot lands near the south pole', () => {
  const top = starById.get(crux.top)
  const bottom = starById.get(crux.bottom)
  const a = celestial(top.ra, top.dec)
  const b = celestial(bottom.ra, bottom.dec)
  const p = { x: a.x + (b.x - a.x) * 5.5, y: a.y + (b.y - a.y) * 5.5, z: a.z + (b.z - a.z) * 5.5 }
  const len = Math.hypot(p.x, p.y, p.z)
  const dec = (Math.asin(p.z / len) * 180) / Math.PI
  assert.ok(dec < -80, `lands at declination ${dec.toFixed(1)}`)
})

test('Sidereal time starts at the start, turns slowly and stops at the end', () => {
  assert.equal(siderealTime(0), sky.start)
  assert.equal(siderealTime(-50), sky.start)
  assert.ok(Math.abs(siderealTime(600) - (sky.start + 10 * sky.perMinute)) < 1e-12)
  assert.equal(siderealTime(1e6), sky.end)
})

test('skyMatrix agrees with horizonVector + toWorld for every star', () => {
  const lst = 10
  const m = skyMatrix(lst, observer.latitude)
  for (const s of stars) {
    const c = celestial(s.ra, s.dec)
    const got = {
      x: m[0] * c.x + m[1] * c.y + m[2] * c.z,
      y: m[3] * c.x + m[4] * c.y + m[5] * c.z,
      z: m[6] * c.x + m[7] * c.y + m[8] * c.z,
    }
    const want = toWorld(horizonVector(s.ra, s.dec, lst, observer.latitude))
    assert.ok(Math.hypot(got.x - want.x, got.y - want.y, got.z - want.z) < 1e-9, s.id)
  }
})

test('Faint stars are repeatable and dimmer than the named ones; brightness is monotonic', () => {
  assert.deepEqual(faintStars(50), faintStars(50))
  assert.equal(faintStars(50).length, 50)
  assert.ok(brightness(-1.4) > brightness(1) && brightness(1) > brightness(4.5))
  assert.ok(brightness(6) > 0 && brightness(-2) <= 1)
})

test('Weather eases toward its target, never overshoots, and snaps', () => {
  const w = new Weather()
  w.target = 1
  let last = 0
  for (let i = 0; i < 10; i++) {
    w.update(1)
    assert.ok(w.value > last && w.value <= 1)
    last = w.value
  }
  assert.ok(last > 0.8)
  for (let i = 0; i < 30; i++) w.update(1)
  assert.equal(w.value, 1)
  assert.ok(clearingSeconds > 0)
  w.target = 0
  w.update(0)
  assert.equal(w.value, 1, 'no time, no change')
  w.snap(0.4)
  assert.deepEqual([w.value, w.target], [0.4, 0.4])
  w.snap(7)
  assert.equal(w.value, 1)
})

test('Lightning is allowed in the storm and not in the calm; rain thins out', () => {
  const w = new Weather()
  assert.equal(w.lightningAllowed, true)
  w.snap(1)
  assert.equal(w.lightningAllowed, false)
  assert.equal(w.rain, 0)
})

test('wantedCalm: missions decide, free roam follows the setting, a won storm clears the sky', () => {
  assert.equal(wantedCalm({ mission: { calm: true }, setting: 'storm', stormOver: false }), 1)
  assert.equal(wantedCalm({ mission: {}, setting: 'calm', stormOver: false }), 0, 'a storm mission ignores the setting')
  assert.equal(wantedCalm({ mission: {}, setting: 'storm', stormOver: true }), 1)
  assert.equal(wantedCalm({ mission: null, setting: 'calm', stormOver: false }), 1)
  assert.equal(wantedCalm({ mission: null, setting: 'storm', stormOver: false }), 0)
  assert.equal(wantedCalm({ mission: null, setting: 'storm', stormOver: true }), 1)
})
