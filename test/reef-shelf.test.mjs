import test from 'node:test'
import assert from 'node:assert/strict'
import { missions } from '../src/game/missions.ts'
import { relative } from '../src/world/hazards.ts'
import { makeFloor, depthAt, reefDepth, reefFringe } from '../src/world/seafloor.ts'
import { censusOffer, censusReach, floorGap, nextReef, reefLetter } from '../src/world/reef-guide.ts'
import { DiveCamera, diveRange, maxTilt, tiltFor } from '../src/dive/dive-camera.ts'

const withReefs = missions.filter((m) => m.reefs?.length)
const plots = (m, origin) => m.reefs.map((r) => ({ ...relative(origin, r.at.fwd, r.at.right), radius: r.radius, health: r.health }))
const headings = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
const origins = [{ x: 0, z: 0 }, { x: 1234, z: -980 }, { x: -3000, z: 4100 }]

test('there is at least one mission with reef plots', () => {
  assert.ok(withReefs.length >= 1)
})

test('every reef plot lies on a lit shelf of 6-16 m at its centre, at every heading and start', () => {
  for (const m of withReefs)
    for (const heading of headings)
      for (const o of origins) {
        const origin = { ...o, heading }
        const reefs = plots(m, origin)
        for (const seed of [m.floorSeed ?? m.number, 1, 77]) {
          const floor = makeFloor(seed, heading, origin, { reefs })
          for (const r of reefs) {
            const d = depthAt(floor, r.x, r.z)
            assert.ok(d >= 6 && d <= 16, `${m.id} seed ${seed} heading ${heading.toFixed(2)}: ${d.toFixed(1)} m at the centre`)
            // Inside the plot the whole floor stays shallow, not only the centre.
            for (let a = 0; a < 8; a++) {
              const e = depthAt(floor, r.x + Math.cos(a) * r.radius * 0.9, r.z + Math.sin(a) * r.radius * 0.9)
              assert.ok(e >= 6 && e <= 16, `${m.id}: ${e.toFixed(1)} m inside the plot`)
            }
          }
        }
      }
})

test('healthy coral grows at about 10 m and bleached at about 13 m', () => {
  const floor = makeFloor(5, 0, { x: 0, z: 0 }, { reefs: [{ x: 0, z: -200, radius: 44, health: 'sehat' }, { x: 300, z: -200, radius: 44, health: 'memutih' }] })
  assert.ok(Math.abs(depthAt(floor, 0, -200) - reefDepth.sehat) < 1)
  assert.ok(Math.abs(depthAt(floor, 300, -200) - reefDepth.memutih) < 1)
})

test('the shelf blends smoothly into the natural floor and changes nothing beyond its fringe', () => {
  const reef = { x: 0, z: -300, radius: 44, health: 'sehat' }
  const plain = makeFloor(3, 0)
  const floor = makeFloor(3, 0, { x: 0, z: 0 }, { reefs: [reef] })
  const far = reef.radius + reefFringe + 1
  assert.equal(depthAt(floor, 0, -300 - far), depthAt(plain, 0, -300 - far))
  let last = depthAt(floor, 0, -300)
  for (let r = 1; r <= far; r += 1) {
    const d = depthAt(floor, 0, -300 - r)
    assert.ok(Math.abs(d - last) < 3, `a step of ${Math.abs(d - last).toFixed(2)} m at ${r} m`)
    last = d
  }
})

test('a floor without reefs is exactly what it was', () => {
  const a = makeFloor(9, 0.4, { x: 10, z: 20 })
  const b = makeFloor(9, 0.4, { x: 10, z: 20 }, { reefs: [] })
  for (const [x, z] of [[0, 0], [100, -300], [-500, 800], [30, -2000]]) assert.equal(depthAt(a, x, z), depthAt(b, x, z))
  assert.deepEqual(a.reefs, [])
})

test('the guide names the plots A and B and points to the nearest one not done', () => {
  const reefs = [{ x: 0, z: -140, radius: 44, health: 'sehat' }, { x: 60, z: -330, radius: 44, health: 'memutih' }]
  assert.equal(reefLetter(0), 'A')
  assert.equal(reefLetter(1), 'B')
  const first = nextReef({ x: 0, z: 0 }, reefs, () => false)
  assert.equal(first.letter, 'A')
  assert.equal(Math.round(first.distance), 140)
  assert.ok(Math.abs(first.bearing) < 1e-9, 'straight ahead (north)')
  assert.equal(first.here, false)
  const next = nextReef({ x: 0, z: -140 }, reefs, (r) => r.health === 'sehat')
  assert.equal(next.letter, 'B')
  assert.ok(next.bearing > 0 && next.bearing < 0.5, 'a little to starboard of north')
  assert.equal(nextReef({ x: 0, z: 0 }, reefs, () => true), null)
  assert.equal(nextReef({ x: 0, z: -140 }, reefs, () => false).here, true)
})

test('the census offer needs a plot below the boat and at most 8 m above the coral', () => {
  assert.equal(censusOffer(false, 3), null)
  assert.deepEqual(censusOffer(true, censusReach), { ready: true })
  assert.deepEqual(censusOffer(true, 14), { ready: false, gap: 14 })
  assert.deepEqual(censusOffer(true, 8.01), { ready: false, gap: 9 })
  assert.equal(floorGap(11, -3), 8)
  assert.equal(floorGap(11, -30), 0)
})

test('the dive camera tilts down when the floor is near and not when it is far', () => {
  assert.equal(tiltFor(40), 0)
  assert.equal(tiltFor(25), 0)
  assert.ok(Math.abs(tiltFor(10) - maxTilt) < 1e-9)
  assert.ok(tiltFor(10) * 180 / Math.PI >= 15 && tiltFor(10) * 180 / Math.PI <= 25, 'between 15 and 25 degrees')
  assert.ok(tiltFor(17) > 0 && tiltFor(17) < maxTilt)
  const boat = { x: 0, y: -4, z: 0, heading: 0 }
  const cam = new DiveCamera()
  const far = cam.pose(boat)
  for (let i = 0; i < 100; i++) cam.update(0.1, 8)
  const near = cam.pose(boat)
  assert.ok(near.look.y < far.look.y - 3, 'the view is lowered')
  assert.equal(near.eye.y, far.eye.y, 'the eye stays where it is')
})

test('the old view is the default: 11 m behind and 5.4 m above the boat, looking 9 m ahead', () => {
  const p = new DiveCamera().pose({ x: 5, y: -10, z: 7, heading: 0 })
  assert.ok(Math.abs(p.eye.x - 5) < 1e-9 && Math.abs(p.eye.z - 18) < 1e-9 && Math.abs(p.eye.y - -4.6) < 1e-9)
  assert.ok(Math.abs(p.look.z - -2) < 1e-9 && Math.abs(p.look.y - -8.2) < 1e-9)
})

test('a drag turns the dive camera round the boat and a pinch changes the distance within 6 to 25 m', () => {
  const cam = new DiveCamera()
  const before = cam.pose({ x: 0, y: -10, z: 0, heading: 0 })
  cam.pan(100, 50)
  assert.ok(cam.yaw < -0.3 && cam.pitch > 0.1)
  const after = cam.pose({ x: 0, y: -10, z: 0, heading: 0 })
  assert.ok(Math.abs(after.eye.x - before.eye.x) > 3, 'the camera has gone round to one side')
  cam.zoom(5)
  assert.equal(cam.range, diveRange.max)
  cam.zoom(-5)
  cam.zoom(-5)
  assert.equal(cam.range, diveRange.min)
  assert.ok(Math.abs(cam.zoomRatio - 1) < 1e-9)
  cam.zoomRatio = 0
  assert.ok(Math.abs(cam.range - diveRange.max) < 1e-9)
  cam.reset()
  assert.equal(cam.yaw, 0)
  assert.ok(Math.abs(cam.range - diveRange.start) < 1e-9)
})

test('the dive camera never goes above the surface or under the sea floor', () => {
  const cam = new DiveCamera()
  cam.pan(0, 1000)
  const high = cam.pose({ x: 0, y: -2.5, z: 0, heading: 0 }, () => 40)
  assert.ok(high.eye.y <= -0.7)
  cam.pan(0, -1000)
  const low = cam.pose({ x: 0, y: -9, z: 0, heading: 0 }, () => 10)
  assert.ok(low.eye.y >= -10 + 0.8 - 1e-9, String(low.eye.y))
})
