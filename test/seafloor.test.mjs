import test from 'node:test'
import assert from 'node:assert/strict'
import {
  makeFloor, depthAt, landformAt, along, echoTime, depthFromEcho, pressureAtm, lightZone, colorsAt, temperatureAt,
  SonarLog, maxProfilePoints, steepest, riverOf, nearestRiver, riverFeel, soundSpeed, shelfDepth, SALINITY, seamountPeak,
} from '../src/world/seafloor.ts'

const f = makeFloor(5, 0)
const at = (u, side = 0) => ({ x: f.dx * u - f.dz * side, z: f.dz * u + f.dx * side })

test('the floor is the same every time for a seed, and differs between seeds', () => {
  assert.equal(depthAt(f, 100, 100), depthAt(makeFloor(5, 0), 100, 100))
  assert.notEqual(makeFloor(5, 0).trench.u, makeFloor(6, 0).trench.u)
})

test('the shelf is shallow, the slope steep, the trench far deeper than the plain', () => {
  const shelf = depthAt(f, at(100).x, at(100).z)
  assert.ok(shelf > 20 && shelf < 70, String(shelf))
  const plain = depthAt(f, at(f.shelfEnd + 800, 600).x, at(f.shelfEnd + 800, 600).z)
  assert.ok(plain > 1500, String(plain))
  const trench = depthAt(f, at(f.trench.u).x, at(f.trench.u).z)
  assert.ok(trench > plain + 1500, `trench ${trench} vs plain ${plain}`)
  // Steep: more than 1 m of depth per 2 m of distance somewhere on the slope.
  let steep = 0
  for (let u = f.shelfEnd; u < f.shelfEnd + 500; u += 10) {
    const a = depthAt(f, at(u).x, at(u).z)
    const b = depthAt(f, at(u + 10).x, at(u + 10).z)
    steep = Math.max(steep, (b - a) / 10)
  }
  assert.ok(steep > 1.5, `max gradient ${steep}`)
})

test('the seamount rises to a peak above its surroundings', () => {
  const top = depthAt(f, f.seamount.x, f.seamount.z)
  assert.ok(top < seamountPeak + 1)
  const around = depthAt(f, f.seamount.x + f.seamount.radius * 1.2, f.seamount.z)
  assert.ok(around > top + 500)
  assert.equal(landformAt(f, f.seamount.x, f.seamount.z), 'seamount')
  assert.equal(landformAt(f, at(50).x, at(50).z), 'shelf')
  assert.equal(landformAt(f, at(f.trench.u).x, at(f.trench.u).z), 'trench')
  assert.equal(landformAt(f, at(f.shelfEnd + 200).x, at(f.shelfEnd + 200).z), 'slope')
})

test('depth never goes above 2 m', () => {
  for (let i = 0; i < 400; i++) assert.ok(depthAt(f, (i - 200) * 15, (i % 37) * 20 - 300) >= 2)
})

test('the echo takes 2 x depth / 1500 s, and the student gets the depth back from it', () => {
  assert.equal(soundSpeed, 1500)
  assert.equal(echoTime(30), 0.04)
  assert.equal(echoTime(1500), 2)
  assert.equal(depthFromEcho(echoTime(480)), 480)
})

test('pressure: about 1 atm more for every 10 m', () => {
  assert.equal(pressureAtm(0), 1)
  assert.equal(pressureAtm(30), 4)
  assert.equal(pressureAtm(60), 7)
  assert.equal(pressureAtm(-5), 1)
})

test('light zones and the colours that fade: red first, blue last', () => {
  assert.equal(lightZone(100), 'terang')
  assert.equal(lightZone(200), 'senja')
  assert.equal(lightZone(999), 'senja')
  assert.equal(lightZone(1000), 'gelap')
  const c = colorsAt(20)
  assert.ok(c.red < c.green && c.green < c.blue)
  assert.ok(colorsAt(0).red === 1)
})

test('temperature falls with depth to the cold of the deep', () => {
  assert.ok(temperatureAt(0) > 28)
  assert.ok(temperatureAt(100) < temperatureAt(0))
  assert.ok(Math.abs(temperatureAt(2000) - 4) < 0.5)
})

test('the sonar log builds a profile of at most 100 points, and finds the slope', () => {
  const log = new SonarLog()
  for (let u = 0; u < 5000; u += 50) log.ping(f, at(u).x, at(u).z)
  assert.equal(log.points.length, maxProfilePoints)
  const first = new SonarLog()
  for (let u = 0; u < f.shelfEnd + 600; u += 50) first.ping(f, at(u).x, at(u).z)
  assert.ok(first.points[0].s === 0)
  assert.ok(steepest(first.points) > 1.5, 'the slope shows')
  const flat = new SonarLog()
  for (let u = 0; u < 400; u += 50) flat.ping(f, at(u).x, at(u).z)
  assert.ok(steepest(flat.points) < 0.5, 'the shelf is almost flat')
  assert.ok(Math.abs(first.points[3].echo - (2 * first.points[3].depth) / 1500) < 1e-12)
  first.reset()
  assert.equal(first.points.length, 0)
})

test('the river pushes down the channel only inside it and only near the bottom', () => {
  const river = riverOf(f)
  const mid = river.path[3]
  const near = nearestRiver(river, mid.x, mid.z)
  assert.ok(near.d < 1e-6)
  const bottom = depthAt(f, mid.x, mid.z)
  const inside = riverFeel(f, river, mid.x, mid.z, bottom - 3)
  assert.equal(inside.inside, true)
  assert.ok(Math.hypot(inside.push.x, inside.push.z) > 2.9)
  // The push points downhill: along the shelf-to-deep direction.
  assert.ok(inside.push.x * f.dx + inside.push.z * f.dz > 0)
  assert.ok(inside.temperature < temperatureAt(bottom - 3))
  assert.ok(inside.salinity > SALINITY)
  // Higher up in the water: no push (but the sensors may warn).
  const high = riverFeel(f, river, mid.x, mid.z, bottom - 30)
  assert.equal(high.inside, false)
  assert.deepEqual(high.push, { x: 0, z: 0 })
  // Away from the channel: no push and normal readings.
  const away = riverFeel(f, river, mid.x + 400, mid.z, bottom - 3)
  assert.equal(away.inside, false)
  assert.equal(away.salinity, SALINITY)
})

import { diveLimits, startDive, stepDive, floorClearance } from '../src/dive/dive.ts'

test('the boat dives to 60 m and no deeper, and says so when pushed against the limit', () => {
  assert.equal(diveLimits.bottom, -60)
  const d = startDive(0)
  let hit = false
  for (let i = 0; i < 400; i++) {
    stepDive(d, { thrust: -1, turn: 0 }, 0.1)
    hit ||= d.pressureLimit === true
  }
  assert.equal(d.y, -60)
  assert.ok(hit)
  const up = startDive(0)
  stepDive(up, { thrust: 1, turn: 0 }, 0.1)
  assert.equal(up.pressureLimit, false)
})

test('over the shelf the sea floor stops the boat 2.5 m above it', () => {
  const d = startDive(0)
  const floorAt = () => 30
  for (let i = 0; i < 400; i++) stepDive(d, { thrust: -1, turn: 0 }, 0.1, false, floorAt)
  assert.ok(Math.abs(d.y - -(30 - floorClearance)) < 1e-9, String(d.y))
  assert.equal(d.pressureLimit === true, false, 'the floor, not the pressure, held it')
  const shallow = startDive(0)
  for (let i = 0; i < 40; i++) stepDive(shallow, { thrust: -1, turn: 0 }, 0.1, false, () => 3)
  assert.ok(shallow.y <= diveLimits.top, 'never above the surface limit')
})
