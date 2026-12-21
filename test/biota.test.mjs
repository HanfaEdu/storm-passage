import { test } from 'node:test'
import assert from 'node:assert/strict'
import { biota, biotaById, checkBiota, eatenBy, identify, keyStep, photoResult, scares, validChain } from '../src/edu/biota.ts'
import { makeSchool, spread, stepSchool, defaultRules } from '../src/world/schools.ts'
import { selectLife, cellSize, insidePatch, patchInCell, reefFish, shapeOf, spawnsAround, spawnsInCell } from '../src/world/reef.ts'
import { depthAt, makeFloor } from '../src/world/seafloor.ts'
import { lifeBudget, presets } from '../src/game/quality.ts'

test('Biota: the data is sound and every animal is reached by exactly one path of 2-4 questions', () => {
  assert.deepEqual(checkBiota(), [])
  assert.ok(biota.length >= 22)
  for (const b of biota) assert.equal(identify(b.kunci)?.id, b.id)
  // No path is a prefix of another (a leaf stays a leaf).
  for (const a of biota) for (const b of biota) if (a !== b) assert.ok(!b.kunci.join('/').startsWith(a.kunci.join('/') + '/'), `${a.id} / ${b.id}`)
})

test('Biota: wrong or incomplete answers lead nowhere', () => {
  assert.equal(identify([]), null)
  assert.equal(identify(['ya']), null)
  assert.equal(identify(['ya', 'ikan', 'kuda', 'ekstra']), null)
  assert.equal(identify(['xx']), null)
  assert.equal(keyStep(['ya']).kind, 'question')
  assert.equal(keyStep(['ya', 'mamalia', 'besar']).biota.id, 'paus')
  assert.equal(keyStep(['tak', 'bercapit']).biota.id, 'kepiting')
})

test('Biota: protected animals are flagged for the teacher, every card has the required parts', () => {
  for (const b of biota) {
    assert.ok(b.nama && b.makan && b.adaptasi && b.tahukahKamu, b.id)
    if (b.dilindungi) assert.equal(b.perluCekGuru, true, b.id)
    assert.ok(['umum', 'jarang', 'langka'].includes(b.langka))
    assert.ok(shapeOf[b.id], `shape for ${b.id}`)
  }
  assert.equal(biotaById('penyu-hijau').dilindungi, true)
})

test('Food chains: valid and invalid', () => {
  assert.equal(validChain(['fitoplankton', 'zooplankton', 'ikan-badut']), true)
  assert.equal(validChain(['alga', 'ikan-kakatua']), true)
  assert.equal(validChain(['lamun', 'dugong']), true)
  assert.equal(validChain(['fitoplankton', 'zooplankton', 'ikan-lentera', 'lumba-lumba']), true)
  assert.equal(validChain(['zooplankton', 'fitoplankton']), false) // the wrong way round
  assert.equal(validChain(['ikan-badut', 'zooplankton']), false) // does not start with a producer
  assert.equal(validChain(['lamun', 'ikan-badut']), false)
  assert.equal(validChain(['alga']), false)
  assert.equal(validChain(['nope', 'alga']), false)
  assert.ok(eatenBy('zooplankton').length >= 4)
})

test('Camera: calm, close and centred gives a good photo; speed scares; off-frame fails', () => {
  const base = { distance: 8, closing: 0.3, speed: 0.5, off: 0.1, half: 0.5 }
  assert.equal(photoResult(base), 'bagus')
  assert.equal(photoResult({ ...base, speed: 2.5 }), 'biasa')
  assert.equal(photoResult({ ...base, off: 0.9 }), 'gagal')
  assert.equal(photoResult({ ...base, distance: 40 }), 'gagal')
  assert.equal(photoResult({ ...base, distance: 4, closing: 2.6 }), 'gagal')
  assert.equal(scares(4, 2.1), true)
  assert.equal(scares(4, 1.9), false)
  assert.equal(scares(9, 5), false)
})

test('Schools: deterministic, stay together near home, flee a threat', () => {
  const a = makeSchool(5, 30, { x: 0, y: -10, z: 0 })
  const b = makeSchool(5, 30, { x: 0, y: -10, z: 0 })
  assert.deepEqual(Array.from(a.pos), Array.from(b.pos))
  for (let i = 0; i < 600; i++) stepSchool(a, 0.1, defaultRules)
  const s = spread(a)
  assert.ok(Math.hypot(s.x, s.z) < 30, `drifted ${s.x} ${s.z}`)
  assert.ok(s.r < 40, `spread ${s.r}`)
  for (let i = 0; i < 30; i++) stepSchool(a, 0.1, defaultRules, { x: s.x + 3, y: s.y, z: s.z })
  const t = spread(a)
  assert.ok(Math.hypot(t.x - s.x, t.z - s.z) > 1, 'it moved away')
  for (const v of a.pos) assert.ok(Number.isFinite(v))
  // never above the surface layer or below the floor
  const c = makeSchool(2, 20, { x: 0, y: -3, z: 0 })
  for (let i = 0; i < 300; i++) stepSchool(c, 0.1, { ...defaultRules, floorAt: () => 5 })
  for (let i = 0; i < c.n; i++) assert.ok(c.pos[i * 3 + 1] <= -1.5 + 1e-6 && c.pos[i * 3 + 1] >= -4 - 1e-6, `y ${c.pos[i * 3 + 1]}`)
})

test('Reef: a healthy reef has more fish than a bleached one; spawns are repeatable and respect depth', () => {
  assert.ok(reefFish('sehat') > 2 * reefFish('memutih'))
  const f = makeFloor(7, 0)
  const d = (x, z) => depthAt(f, x, z)
  const seen = new Set()
  let patches = 0
  for (let cx = -6; cx <= 6; cx++) for (let cz = -6; cz <= 6; cz++) {
    const p = patchInCell(7, cx, cz, d)
    const q = patchInCell(7, cx, cz, d)
    assert.deepEqual(p, q)
    if (p) {
      patches++
      assert.ok(d(p.x, p.z) >= 6 && d(p.x, p.z) <= 46)
      assert.ok(insidePatch(p, p.x, p.z))
    }
    for (const s of spawnsInCell(7, cx, cz, d)) {
      seen.add(s.id)
      assert.ok(s.y <= -1.2, `${s.id} above water`)
      assert.ok(shapeOf[s.id], s.id)
      assert.ok(-s.y <= d(s.x, s.z) + 1e-6 + 0.01, `${s.id} below the floor`)
      if (s.id === 'ikan-lentera') assert.ok(d(s.x, s.z) > 50 && -s.y >= 45, 'by day lantern fish stay on the deepest floor')
    }
  }
  assert.ok(patches > 5, `patches ${patches}`)
  for (const id of ['karang', 'ikan-badut', 'lamun', 'ikan-kakatua', 'ubur-ubur', 'fitoplankton']) assert.ok(seen.has(id), `${id} never spawns`)
})

test('Reef: mission patches replace chance ones and active kinds are capped', () => {
  const f = makeFloor(3, 0)
  const d = (x, z) => depthAt(f, x, z)
  const fixed = [{ x: 100, z: -100, radius: 40, health: 'memutih' }, { x: 340, z: -100, radius: 40, health: 'sehat' }]
  const around = spawnsAround(3, 100, -100, d, fixed)
  const kakatua = around.filter((s) => s.id === 'ikan-kakatua')
  assert.ok(kakatua.length >= 1)
  assert.equal(kakatua.find((s) => s.patch?.health === 'memutih')?.n, reefFish('memutih'))
  const capped = selectLife(around, lifeBudget(presets.potato))
  assert.ok(new Set(capped.map((s) => s.id)).size <= presets.potato.kinds)
  assert.ok(capped.length > 0 && capped.some((s) => s.id === 'ikan-kakatua'))
  assert.ok(cellSize > 0)
})

import { Census, accuracy, bars, conclusion, plotsDone, censusSeconds } from '../src/edu/census.ts'

test('Census: counting, accuracy, conclusion from the student\'s own numbers', () => {
  const c = new Census('sehat', 18)
  for (let i = 0; i < 17; i++) c.tap()
  c.untap()
  assert.equal(c.counted, 16)
  assert.equal(c.done, false)
  c.update(30)
  assert.equal(c.left, censusSeconds - 30)
  assert.equal(c.update(40), true)
  c.tap()
  assert.equal(c.counted, 16, 'no counting after time is up')
  assert.equal(accuracy(18, 18), 'tepat')
  assert.equal(accuracy(17, 18), 'tepat')
  assert.equal(accuracy(14, 18), 'dekat')
  assert.equal(accuracy(5, 18), 'meleset')
  assert.equal(accuracy(6, 6), 'tepat')
  assert.equal(accuracy(8, 6), 'dekat')
  const t = { sehat: c.result() }
  assert.equal(plotsDone(t), 1)
  assert.equal(conclusion(t), null)
  t.memutih = { counted: 5, truth: 6 }
  assert.equal(plotsDone(t), 2)
  assert.equal(conclusion(t), 'sehat-lebih-banyak')
  assert.equal(conclusion({ sehat: { counted: 4, truth: 4 }, memutih: { counted: 5, truth: 5 } }), 'sama')
  assert.equal(conclusion({ sehat: { counted: 2, truth: 4 }, memutih: { counted: 9, truth: 9 } }), 'memutih-lebih-banyak')
  const b = bars(t)
  assert.equal(b[0].height, 1)
  assert.ok(b[1].height < 1)
})

import { emptyProgress, hasProgress, identifiedCount, recordIdentified, recordPhoto, recordResult, sanitizeProgress } from '../src/game/progress.ts'
import { diveSpeed, startDive, stepDive } from '../src/dive/dive.ts'

test('Progress: photos and identification are kept, old saves still load, bad data is dropped', () => {
  let p = emptyProgress()
  assert.deepEqual(p.biota, {})
  assert.equal(hasProgress(p), false)
  p = recordPhoto(p, 'penyu-hijau', 'biasa', 12.4, 'terang')
  p = recordPhoto(p, 'penyu-hijau', 'bagus', 30, 'terang')
  assert.equal(p.biota['penyu-hijau'].photos, 2)
  assert.equal(p.biota['penyu-hijau'].depth, 12, 'the first photo keeps its depth')
  assert.equal(p.biota['penyu-hijau'].best, true)
  assert.equal(p.biota['penyu-hijau'].identified, false)
  assert.equal(hasProgress(p), true)
  p = recordIdentified(p, 'penyu-hijau')
  p = recordIdentified(p, 'paus')
  assert.equal(identifiedCount(p), 2)
  assert.equal(p.biota.paus.photos, 0)
  // A finished mission keeps the sea-life record.
  const after = recordResult(p, 'lepas-tambat', 1, 3, 100)
  assert.equal(identifiedCount(after), 2)
  // Round trip and old saves.
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(p))).biota, p.biota)
  assert.deepEqual(sanitizeProgress({ unlocked: 2 }).biota, {})
  const dirty = sanitizeProgress({ biota: { a: { photos: 'x' }, b: 5, c: { photos: 2, identified: true, depth: -4, zone: 'x'.repeat(50) } } })
  assert.deepEqual(Object.keys(dirty.biota), ['c'])
  assert.equal(dirty.biota.c.depth, 0)
  assert.equal(dirty.biota.c.zone.length, 20)
})

test('Dive: photo mode slows the boat to a calm crawl', () => {
  const run = (calm) => {
    const d = startDive(0)
    d.whaleCenter = { x: 900, z: 900 }
    stepDive(d, { thrust: 0, turn: 0 }, 1, false, undefined, calm)
    return Math.hypot(d.x, d.z)
  }
  assert.ok(Math.abs(run(false) - diveSpeed.cruise) < 1e-6)
  assert.ok(Math.abs(run(true) - diveSpeed.calm) < 1e-6)
  assert.ok(diveSpeed.calm <= 2, 'below the scare speed')
})

import { MissionRunner } from '../src/game/mission-runner.ts'
import { missionById } from '../src/game/missions.ts'
import { bonusMet } from '../src/game/scoring.ts'

test('The reef census mission: photographing and counting finish it; a frightened animal costs the third star', () => {
  const def = missionById('sensus-terumbu')
  assert.equal(def.needs, 'dive')
  assert.equal(def.reefs.length, 2)
  assert.deepEqual(def.reefs.map((r) => r.health).sort(), ['memutih', 'sehat'])
  const run = (scares) => {
    const r = new MissionRunner(def, { x: 0, z: 0, heading: 0 })
    for (let i = 0; i < scares; i++) r.addScare()
    const boat = (extra) => ({ x: 0, z: 0, speed: 0, heading: 0, hull: 100, ...extra })
    let events = r.update(1, boat({ lifeFound: 4, plotsDone: 2 }))
    assert.equal(events.filter((e) => e.type === 'objective-done').length, 0, 'four animals are not five')
    events = r.update(1, boat({ lifeFound: 5, plotsDone: 0 }))
    assert.equal(events.filter((e) => e.type === 'objective-done').length, 1)
    events = r.update(1, boat({ lifeFound: 5, plotsDone: 1 }))
    assert.equal(events.filter((e) => e.type === 'mission-complete').length, 0)
    events = r.update(1, boat({ lifeFound: 5, plotsDone: 2 }))
    return events.find((e) => e.type === 'mission-complete')
  }
  const calm = run(0)
  assert.ok(calm)
  assert.deepEqual(calm.goals, [true, true, true])
  const scared = run(1)
  assert.deepEqual(scared.goals, [true, true, false])
  assert.equal(bonusMet({ kind: 'no-scare' }, { scares: 0 }), true)
  assert.equal(bonusMet({ kind: 'no-scare' }, {}), true)
  assert.equal(bonusMet({ kind: 'no-scare' }, { scares: 2 }), false)
})
