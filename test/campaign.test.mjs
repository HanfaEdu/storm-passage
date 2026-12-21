import { test } from 'node:test'
import assert from 'node:assert/strict'
import { campaignOrder, chapterOf, chapters, isOpen, legacyOrder, slotOf, waitsFor } from '../src/game/campaign.ts'
import { MissionRunner } from '../src/game/mission-runner.ts'
import { missionById, missions, unlockAfter } from '../src/game/missions.ts'
import { campaignVersion, emptyProgress, loadProgress, migrateProgress, recordResult } from '../src/game/progress.ts'
import { Cargo } from '../src/game/cargo.ts'
import { bonusMet } from '../src/game/scoring.ts'
import { Recorder, faster, ghostAt, lead, loadTrack, pathAlong, pathLength, sanitizeTrack, sampleRate } from '../src/game/ghost.ts'
import { makeFloor, profileStats, SonarLog, depthAt, landformAt, riverOf } from '../src/world/seafloor.ts'
import { initLang, t } from '../src/ui/strings.ts'

const origin = { x: 0, z: 0, heading: 0 }
const boat = (over = {}) => ({ x: 0, z: 0, speed: 10, heading: 0, hull: 100, ...over })
const star = { stars: 2, time: 100 }
const campaign = () => missions.map((m) => ({ id: m.id, unlocks: unlockAfter(m.id) }))

test('Campaign: four chapters, sixteen missions, in the order of the missions list', () => {
  assert.deepEqual(chapters.map((c) => c.missions.length), [4, 5, 4, 3])
  assert.equal(campaignOrder.length, 16)
  assert.deepEqual(missions.map((m) => m.id), campaignOrder)
  assert.equal(new Set(campaignOrder).size, 16)
  assert.equal(slotOf('lepas-tambat'), 1)
  assert.equal(slotOf('turun-ke-palung'), 16)
  assert.equal(chapterOf('kabut-malam'), 2)
  // Every id of the old campaign still exists, so saved results are not lost.
  for (const id of legacyOrder) assert.ok(campaignOrder.includes(id), id)
})

test('Campaign: chapters 1-3 open one after another, the sea floor opens after chapter 2', () => {
  const p = emptyProgress()
  assert.equal(isOpen('lepas-tambat', p), true)
  assert.equal(isOpen('cari-pelampung', p), false)
  assert.equal(isOpen('nope', p), false)
  // Chapter 2 done (and everything before it): the sea floor opens at its first mission only.
  const best = {}
  for (const id of [...chapters[0].missions, ...chapters[1].missions]) best[id] = star
  const done = { ...p, unlocked: 10, best }
  assert.equal(isOpen('kabut-malam', done), true, 'chapter 3 follows chapter 2')
  assert.equal(isOpen('lomba-pinisi', done), false)
  assert.equal(isOpen('peta-gema', done), true, 'the sea floor opens without chapter 3')
  assert.equal(isOpen('sungai-dasar', done), false)
  assert.equal(isOpen('sungai-dasar', { ...done, best: { ...best, 'peta-gema': star } }), true)
  // One chapter 2 mission missing keeps the sea floor shut, and says why.
  const partial = { ...done, best: { ...best } }
  delete partial.best['tembok-air']
  assert.equal(isOpen('peta-gema', partial), false)
  assert.equal(waitsFor('peta-gema', partial), 'chapter')
  assert.equal(waitsFor('kabut-malam', { ...p, unlocked: 1 }), 'previous')
  assert.equal(waitsFor('lepas-tambat', p), null)
})

test('Campaign: finishing missions in order opens the next place', () => {
  let p = emptyProgress()
  for (const id of campaignOrder.slice(0, 5)) {
    assert.equal(isOpen(id, p), true, id)
    p = recordResult(p, id, unlockAfter(id) - 1, 2, 100)
  }
  assert.equal(p.unlocked, 6)
  assert.equal(isOpen('jejak-paus', p), true)
  assert.equal(isOpen('sensus-terumbu', p), false)
})

test('Migration: the old order is mapped once and nothing that was open becomes locked', () => {
  const legacyAt = (n, best = {}) => ({ ...emptyProgress(), unlocked: n, best, order: 1 })
  // The whale mission was open (old 6): so are the new missions in its places.
  const six = migrateProgress(legacyAt(6), campaign(), undefined, legacyOrder)
  assert.equal(six.order, campaignVersion)
  for (const id of legacyOrder.slice(0, 6)) assert.equal(isOpen(id, six), true, id)
  // Old 7 was "Tembok Air": now the ninth place, which opens the Spice Run and the Reef Census before it.
  const seven = migrateProgress(legacyAt(7), campaign(), undefined, legacyOrder)
  assert.equal(isOpen('tembok-air', seven), true)
  assert.equal(isOpen('antar-rempah', seven), true)
  assert.equal(isOpen('sensus-terumbu', seven), true)
  assert.equal(isOpen('kabut-malam', seven), false)
  for (const id of legacyOrder.slice(0, 7)) assert.equal(isOpen(id, seven), true, id)
  // The whole old campaign was open (old 10): the first three chapters open entirely.
  const ten = migrateProgress(legacyAt(10), campaign(), undefined, legacyOrder)
  for (const id of campaignOrder.slice(0, 13)) assert.equal(isOpen(id, ten), true, id)
  // Mapping twice does not map again: the saved count is now in the new order.
  assert.deepEqual(migrateProgress(seven, campaign(), undefined, legacyOrder), seven)
  const again = migrateProgress({ ...seven, unlocked: 3 }, campaign(), undefined, legacyOrder)
  assert.equal(again.unlocked, 3, 'a progress already in the new order keeps its own count')
  // Results are kept by id.
  const kept = migrateProgress(legacyAt(3, { 'lepas-tambat': star }), campaign(), undefined, legacyOrder)
  assert.deepEqual(kept.best['lepas-tambat'], star)
  // Progress saved before 12F has no marker; new progress starts in the new order.
  assert.equal(loadProgress(() => JSON.stringify({ unlocked: 4 })).order, 1)
  assert.equal(emptyProgress().order, campaignVersion)
  assert.equal(loadProgress(() => null).order, campaignVersion)
})

test('Every new mission has its texts, a guide line and a hint in both languages', () => {
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams(`lang=${lang}`), null)
    for (const id of campaignOrder) {
      assert.ok(t(`daeng.${id}`).length > 10, `${lang} daeng.${id}`)
    }
    for (const c of chapters) assert.ok(t(`chapter.${c.id}`).length > 3, `${lang} chapter.${c.id}`)
    for (const n of [11, 12, 13, 14, 15, 16]) assert.equal(missionById(missions.find((m) => m.number === n).id).goals, 3)
    for (const key of ['hint.cargo', 'hint.fog', 'hint.race', 'hint.sonar', 'hint.river', 'hint.deep', 'daeng.combo', 'daeng.fail']) assert.ok(t(key).length > 10, key)
  }
  initLang(new URLSearchParams(), null)
})

// ── the six new missions ──

test('Antar Rempah: the cargo counts for the bonus; the harbour and a question finish it', () => {
  const def = missionById('antar-rempah')
  assert.equal(def.cargo, true)
  assert.deepEqual(def.bonus, { kind: 'cargo', min: 80 })
  assert.ok(def.phenomena.some((p) => p.kind === 'whirlpool') && def.phenomena.some((p) => p.kind === 'current') && def.phenomena.some((p) => p.kind === 'ship'))
  const run = new MissionRunner(def, origin)
  let events = run.update(0.1, boat({ cargo: 90 }))
  const harbour = def.objectives[0].at
  events = run.update(0.1, boat({ x: harbour.right, z: -harbour.fwd, cargo: 90 }))
  assert.ok(events.some((e) => e.type === 'objective-done'))
  assert.equal(run.current.kind, 'quiz')
  run.quizDone()
  const done = run.update(0.1, boat({ x: harbour.right, z: -harbour.fwd, cargo: 90 })).find((e) => e.type === 'mission-complete')
  assert.ok(done)
  assert.equal(done.goals[2], true, 'cargo 90 meets the bonus')
  const spoiled = new MissionRunner(def, origin)
  spoiled.update(0.1, boat())
  spoiled.update(0.1, boat({ x: harbour.right, z: -harbour.fwd, cargo: 50 }))
  spoiled.quizDone()
  assert.equal(spoiled.update(0.1, boat({ x: harbour.right, z: -harbour.fwd, cargo: 50 })).find((e) => e.type === 'mission-complete').goals[2], false)
  assert.equal(bonusMet({ kind: 'cargo', min: 80 }, { cargo: 79 }), false)
})

test('Antar Rempah: a slam spoils cargo, small ones do not, and it never goes below zero', () => {
  const c = new Cargo()
  assert.equal(c.hit(0.3), 0)
  assert.ok(c.hit(0.9) > 0)
  assert.equal(c.lose(-5), 0)
  const left = c.value
  assert.equal(c.lose(1000), left)
  assert.equal(c.value, 0)
})

test('Kabut Malam: markerless coordinates, a ship in the fog, and failing on the hull', () => {
  const def = missionById('kabut-malam')
  assert.ok(def.objectives.filter((o) => o.type === 'coordinate').length >= 3)
  assert.ok(def.phenomena.some((p) => p.kind === 'fog') && def.phenomena.some((p) => p.kind === 'ship'))
  const run = new MissionRunner(def, origin)
  const view = run.viewFrom({ x: 0, z: 0 })
  assert.equal(view.bearing, null, 'no marker or bearing until help is asked for')
  const hit = run.update(0.1, boat({ hull: 0 }))
  assert.equal(hit.at(-1).type, 'mission-failed')
  assert.equal(hit.at(-1).reason, 'hull')
  // Reaching the first coordinate and answering the direction question moves on.
  const second = new MissionRunner(def, origin)
  const c = def.objectives[0].at
  const ev = second.update(0.1, boat({ x: c.east, z: -c.north }))
  assert.ok(ev.some((e) => e.type === 'objective-done'))
  assert.equal(second.current.kind, 'quiz')
})

test('Lomba Pinisi: the first question is not timed, and the ghost decides the bonus star', () => {
  const def = missionById('lomba-pinisi')
  assert.ok(def.ghost && def.ghost.path.length >= 3)
  const run = new MissionRunner(def, origin, { ghostTime: 100 })
  for (let i = 0; i < 50; i++) run.update(1, boat())
  assert.equal(run.elapsed, 0, 'the clock waits for the answer')
  run.quizDone()
  run.update(0.1, boat())
  assert.equal(run.current.kind, 'buoy')
  const finish = (ghostTime, seconds) => {
    const r = new MissionRunner(def, origin, { ghostTime })
    r.update(0.1, boat())
    r.quizDone()
    r.update(0.01, boat())
    const all = []
    for (const o of def.objectives.slice(1)) all.push(...r.update(seconds / 4, boat({ x: o.at.right, z: -o.at.fwd })))
    return all.find((e) => e.type === 'mission-complete')
  }
  assert.equal(finish(100, 80).goals[2], true, 'quicker than the ghost')
  assert.equal(finish(60, 80).goals[2], false, 'slower than the ghost')
  assert.equal(finish(undefined, 80).goals[2], false, 'no ghost, no star')
})

test('Ghost: recorded twice a second, replayed by time, kept only when quicker, safe to load', () => {
  const rec = new Recorder()
  for (let i = 0; i < 40; i++) rec.push(0.1, 100 + i, 50)
  const track = rec.finish('lomba-pinisi', 4)
  assert.equal(track.xz.length / 2, 1 + 4 * sampleRate, 'one sample every half second, plus the start')
  assert.deepEqual(track.xz.slice(0, 2), [0, 0])
  const mid = ghostAt(track, 2)
  assert.ok(mid.x > 0 && mid.x < 40 && mid.z === 0 && !mid.done)
  assert.equal(ghostAt(track, 99).done, true)
  assert.equal(ghostAt(track, -3).x, 0)
  assert.ok(lead(track, 2, 0, 0) < 0, 'standing at the start is behind the ghost')
  assert.ok(lead(track, 2, 39, 0) > 0, 'the end of the path is ahead of it')
  const slower = { ...track, time: 9 }
  assert.equal(faster(track, slower), track)
  assert.equal(faster(slower, track), track)
  assert.equal(faster(null, track), track)
  assert.equal(faster(track, { ...slower, mission: 'other' }).mission, 'other')
  // A default path along points.
  const path = pathAlong('lomba-pinisi', [{ x: 0, z: -100 }, { x: 80, z: -100 }], 10)
  assert.ok(Math.abs(pathLength(path.xz) - 180) < 1)
  assert.ok(Math.abs(path.time - 18) < 1)
  // Loading: only well-formed paths; nothing throws.
  assert.equal(sanitizeTrack(null), null)
  assert.equal(sanitizeTrack({ mission: 'a', time: 5, xz: [0, 0, 1] }), null)
  assert.equal(sanitizeTrack({ mission: 'a', time: -1, xz: [0, 0, 1, 1] }), null)
  assert.equal(sanitizeTrack({ mission: 'a', time: 5, xz: [0, 0, 1, NaN] }), null)
  assert.ok(sanitizeTrack({ mission: 'a', time: 5, xz: [0, 0, 1.234, 1] }))
  assert.equal(loadTrack(() => '{bad json'), null)
  assert.equal(loadTrack(() => null), null)
  assert.deepEqual(loadTrack(() => JSON.stringify(track)).xz, track.xz)
  // The recorder never grows without bound.
  const long = new Recorder()
  for (let i = 0; i < 5000; i++) long.push(1, i, 0)
  assert.ok(long.xz.length <= 2400)
})

test('Peta Gema: the profile along the course crosses shelf, slope and a seamount', () => {
  const def = missionById('peta-gema')
  assert.equal(def.sonar, true)
  const floor = makeFloor(def.floorSeed ?? def.number, 0)
  const log = new SonarLog()
  // Sail straight north, pinging every 50 m (Peta Gema's own course).
  for (let i = 0; i <= 32; i++) log.ping(floor, 0, -i * 50)
  const stats = profileStats(log.points)
  assert.equal(stats.points, 33)
  assert.ok(stats.relief > 600, `relief ${stats.relief}`)
  const depths = log.points.map((p) => p.depth)
  assert.ok(depths[0] < 60, 'starts on the shelf')
  assert.ok(Math.max(...depths) > 1000, 'passes the slope onto the plain')
  assert.ok(depths.at(-1) < Math.max(...depths) - 300, 'the seamount comes back up')
  assert.ok(depthAt(floor, 0, -1480) < 450, 'a seamount stands on the course')
  // Pinging again on the same spot adds nothing; too few points do not finish it.
  const spam = new SonarLog()
  for (let i = 0; i < 10; i++) spam.ping(floor, 0, -10)
  assert.equal(profileStats(spam.points).points, 1)
  const run = new MissionRunner(def, origin)
  run.update(0.1, boat({ profile: { points: 11, relief: 900 } }))
  assert.equal(run.current.kind, 'sonar-profile')
  run.update(0.1, boat({ profile: { points: 12, relief: 300 } }))
  assert.equal(run.current.kind, 'sonar-profile', 'the profile must also cover the depth range')
  run.update(0.1, boat({ profile: { points: 12, relief: 900 } }))
  assert.equal(run.current.kind, 'quiz')
  run.quizDone()
  const end = run.update(0.1, boat({ profile: { points: 25, relief: 900 } })).find((e) => e.type === 'mission-complete')
  assert.ok(end)
  assert.equal(end.goals[2], true, '25 points reach the third star')
  const few = new MissionRunner(def, origin)
  few.update(0.1, boat({ profile: { points: 12, relief: 900 } }))
  few.quizDone()
  assert.equal(few.update(0.1, boat({ profile: { points: 12, relief: 900 } })).find((e) => e.type === 'mission-complete').goals[2], false)
})

test('Sungai Dasar: reach the river, stay in its channel, then answer; leaving the channel resets the hold', () => {
  const def = missionById('sungai-dasar')
  assert.equal(def.needs, 'dive')
  const floor = makeFloor(def.floorSeed, 0)
  assert.ok(floor.shelfEnd > 500)
  const run = new MissionRunner(def, origin)
  const mouth = def.objectives[0].at
  run.update(0.1, boat({ x: mouth.right, z: -mouth.fwd }))
  assert.equal(run.current.kind, 'river-ride')
  for (let i = 0; i < 5; i++) run.update(1, boat({ inRiver: true }))
  run.update(1, boat({ inRiver: false }))
  for (let i = 0; i < 5; i++) run.update(1, boat({ inRiver: true }))
  assert.equal(run.current.kind, 'river-ride', 'the hold started again after leaving the channel')
  run.update(1.1, boat({ inRiver: true }))
  assert.equal(run.current.kind, 'quiz')
})

test('Turun ke Palung: deep enough is a depth in metres; the boat is rated to 60 m so the goal fits', () => {
  const def = missionById('turun-ke-palung')
  assert.equal(def.needs, 'dive')
  const goal = def.objectives.find((o) => o.type === 'depth-reach')
  assert.ok(goal.meters < 60, 'the goal is above the 60 m limit')
  // The floor under the buoy is deep enough to dive to the goal.
  const mouth = def.objectives[0].at
  const floor = makeFloor(def.floorSeed, 0)
  assert.ok(depthAt(floor, mouth.right, -mouth.fwd) > goal.meters + 2)
  const run = new MissionRunner(def, origin)
  run.update(0.1, boat({ x: mouth.right, z: -mouth.fwd }))
  assert.equal(run.current.kind, 'depth-reach')
  run.update(0.1, boat({ depth: 40 }))
  assert.equal(run.current.kind, 'depth-reach')
  run.update(0.1, boat({ depth: goal.meters }))
  assert.equal(run.current.kind, 'quiz')
})

test('The first waterspout appears in Jarak Petir and Tembok Air has two, with a lightning question', () => {
  const petir = missionById('jarak-petir')
  assert.equal(petir.phenomena.filter((p) => p.kind === 'waterspout').length, 1)
  assert.ok(petir.objectives.some((o) => o.type === 'strait-guard'))
  const wall = missionById('tembok-air')
  assert.equal(wall.phenomena.filter((p) => p.kind === 'waterspout').length, 2)
  assert.ok(wall.phenomena.some((p) => p.kind === 'debris'))
  assert.ok(wall.objectives.some((o) => o.type === 'quiz' && o.konsep === 'petir-kilat-guntur'))
})

test('A sea floor placed at the boat\'s start has the same shape, shifted', () => {
  const at = { x: -57.6, z: -23.7 }
  const a = makeFloor(23, 0)
  const b = makeFloor(23, 0, at)
  assert.equal(b.shelfEnd, a.shelfEnd)
  for (const [x, z] of [[0, 0], [30, -400], [-20, -900], [60, -1500]]) {
    assert.equal(landformAt(b, at.x + x, at.z + z), landformAt(a, x, z))
    assert.ok(Math.abs(depthAt(b, at.x + x, at.z + z) - depthAt(a, x, z)) < 12, `${x},${z}`)
  }
  // The river and the buoy that leads to it move with the start, so the course is the same on any spawn.
  const ra = riverOf(a).path[1]
  const rb = riverOf(b).path[1]
  assert.ok(Math.abs(rb.x - ra.x - at.x) < 1e-9 && Math.abs(rb.z - ra.z - at.z) < 1e-9)
})
