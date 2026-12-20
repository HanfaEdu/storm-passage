import assert from 'node:assert/strict'
import test from 'node:test'
import { Flow } from '../src/game/flow.ts'
import { addJournal, bestScore, emptyProgress, hasProgress, isNewRecord, loadProgress, migrateProgress, recordResult } from '../src/game/progress.ts'
import { SettingsStore, defaults, loadSettings, sanitize, settingsKey } from '../src/game/settings.ts'

function memory(seed = {}) {
  const data = { ...seed }
  return { data, read: (k) => data[k] ?? null, write: (k, v) => void (data[k] = v) }
}

test('sanitize clamps, rounds and replaces bad values', () => {
  const s = sanitize({ volume: 400, sensitivity: 0.1, quality: 'ultra', lang: 'fr', shake: 'yes', invertY: true })
  assert.equal(s.volume, 100)
  assert.equal(s.sensitivity, 0.5)
  assert.equal(s.quality, defaults.quality)
  assert.equal(s.lang, 'id')
  assert.equal(s.shake, true)
  assert.equal(s.invertY, true)
  assert.deepEqual(sanitize(null), defaults)
  assert.equal(sanitize({ volume: NaN }).volume, 100)
})

test('weather: storm by default; only calm or storm are accepted', () => {
  assert.equal(defaults.weather, 'storm')
  assert.equal(sanitize({ weather: 'calm' }).weather, 'calm')
  assert.equal(sanitize({ weather: 'foggy' }).weather, 'storm')
  assert.equal(sanitize({ weather: 3 }).weather, 'storm')
})

test('settings survive a reload and migrate from the older separate keys', () => {
  const m = memory()
  const a = new SettingsStore(m.read, m.write)
  a.set({ volume: 40, quality: 'high', lang: 'en' })
  const b = new SettingsStore(m.read, m.write)
  assert.equal(b.value.volume, 40)
  assert.equal(b.value.quality, 'high')
  assert.equal(b.value.lang, 'en')
  const old = loadSettings(
    memory({ 'storm-passage.quality': 'medium', 'storm-passage.fps': 'on', 'storm-passage.encounters': 'off', 'storm-passage.lang': 'en' }).read,
  )
  assert.equal(old.quality, 'medium')
  assert.equal(old.showFps, true)
  assert.equal(old.encounters, false)
  assert.equal(old.lang, 'en')
  assert.deepEqual(loadSettings(memory({ [settingsKey]: '{broken' }).read), defaults)
})

test('the store notifies only for real changes and survives failing storage', () => {
  const calls = []
  const store = new SettingsStore(() => null, () => { throw new Error('blocked') })
  store.on((_, changed) => calls.push(changed))
  store.set({ volume: 100 })
  store.set({ volume: 30, invertY: true })
  assert.deepEqual(calls, [['volume', 'invertY']])
  assert.equal(store.value.volume, 30)
})

test('progress: unlocks the next mission, keeps the better result, ignores junk', () => {
  let p = emptyProgress()
  assert.equal(hasProgress(p), false)
  p = recordResult(p, 'm1', 1, 2, 100)
  assert.equal(p.unlocked, 2)
  assert.equal(hasProgress(p), true)
  p = recordResult(p, 'm1', 1, 1, 50)
  assert.deepEqual(p.best.m1, { stars: 2, time: 100 })
  p = recordResult(p, 'm1', 1, 2, 80)
  assert.deepEqual(p.best.m1, { stars: 2, time: 80 })
  p = recordResult(p, 'm2', 2, 3, 200)
  assert.equal(p.unlocked, 3)
  assert.equal(addJournal(addJournal(p, 'whale'), 'whale').journal.length, 1)
  assert.deepEqual(loadProgress(() => 'nope'), emptyProgress())
  assert.equal(loadProgress(() => JSON.stringify({ unlocked: -4, best: { x: { stars: 9, time: 5 } } })).best.x.stars, 3)
})

test('flow: menu → mission → play → pause → result, and the guards in between', () => {
  const f = new Flow()
  const seen = []
  f.on((flow, from) => seen.push(from + '>' + flow.screen))
  f.pause() // nothing to pause yet
  f.start('mission')
  assert.equal(f.screen, 'menu')
  f.openMissions()
  f.brief('m1')
  assert.equal(f.screen, 'briefing')
  f.back()
  assert.equal(f.screen, 'missions')
  f.brief('m1')
  f.start('mission')
  assert.equal(f.playing, true)
  assert.equal(f.atMenu, false)
  f.pause()
  assert.equal(f.frozen, true)
  f.restart()
  assert.equal(f.playing, true)
  f.finish()
  assert.equal(f.screen, 'result')
  assert.equal(f.atMenu, true)
  f.restart()
  assert.equal(f.playing, true)
  f.pause()
  f.toMenu()
  assert.equal(f.screen, 'menu')
  assert.equal(f.mode, null)
  f.start('free')
  assert.equal(f.mode, 'free')
  f.finish() // free roam has no result screen
  assert.equal(f.playing, true)
  assert.ok(seen.length >= 8)
})

test('link overrides apply for the visit but are not saved; a choice replaces them', () => {
  const m = memory()
  const store = new SettingsStore(m.read, m.write)
  store.override({ quality: 'high', encounters: false })
  assert.equal(store.value.quality, 'high')
  assert.equal(store.value.encounters, false)
  assert.equal(m.data[settingsKey], undefined)
  store.set({ volume: 20 })
  const saved = JSON.parse(m.data[settingsKey])
  assert.equal(saved.quality, 'low') // the link's quality was not persisted
  assert.equal(saved.encounters, true)
  assert.equal(store.value.quality, 'high') // still the link's value this visit
  store.set({ quality: 'medium' })
  assert.equal(store.value.quality, 'medium')
  assert.equal(JSON.parse(m.data[settingsKey]).quality, 'medium')
})

test('progress: the best score is kept on its own, and old saves still read', () => {
  const old = { unlocked: 3, best: { m1: { stars: 2, time: 90 } }, journal: [], distance: 0, edu: {} }
  const loaded = loadProgress(() => JSON.stringify(old))
  assert.deepEqual(loaded.best.m1, { stars: 2, time: 90 })
  assert.equal(bestScore(loaded, 'm1'), 0)
  assert.equal(isNewRecord(loaded, 'm1', 1500), false, 'nothing to beat yet: no "record" banner')

  let p = recordResult(loaded, 'm1', 1, 3, 120, { score: 1500, goals: [true, true, true] })
  assert.equal(p.best.m1.stars, 3)
  assert.equal(bestScore(p, 'm1'), 1500)
  assert.deepEqual(p.best.m1.goals, [true, true, true])
  assert.equal(isNewRecord(p, 'm1', 1600), true)
  assert.equal(isNewRecord(p, 'm1', 1500), false)

  // A worse run for stars still counts for the score, and the stars are kept.
  p = recordResult(p, 'm1', 1, 1, 400, { score: 1700, goals: [true, false, false] })
  assert.equal(p.best.m1.stars, 3)
  assert.equal(p.best.m1.score, 1700)
  assert.deepEqual(p.best.m1.goals, [true, true, true])
  // A lower score never replaces the best.
  p = recordResult(p, 'm1', 1, 3, 100, { score: 900, goals: [true, true, true] })
  assert.equal(p.best.m1.score, 1700)
  assert.equal(p.best.m1.time, 100)
})

test('progress: bad score and goal data is dropped when loading', () => {
  const raw = {
    unlocked: 2,
    best: {
      a: { stars: 3, time: 10, score: 1234.6, goals: [true, true, true] },
      b: { stars: 2, time: 10, score: -50, goals: [true, 'x'] },
      c: { stars: 1, time: 10, score: 'high' },
    },
  }
  const p = loadProgress(() => JSON.stringify(raw))
  assert.equal(p.best.a.score, 1235)
  assert.deepEqual(p.best.a.goals, [true, true, true])
  assert.equal(p.best.b.score, undefined)
  assert.equal(p.best.b.goals, undefined)
  assert.equal(p.best.c.score, undefined)
})

test('progress: the score and goals survive the campaign migration', () => {
  const p = loadProgress(() => JSON.stringify({ unlocked: 2, best: { 'lepas-tambat': { stars: 3, time: 50, score: 1400, goals: [true, true, true] } } }))
  const m = migrateProgress(p, [{ id: 'lepas-tambat', unlocks: 2 }, { id: 'cari-pelampung', unlocks: 3 }])
  assert.equal(m.best['lepas-tambat'].score, 1400)
})

test('13A: the new control settings have safe defaults and are clamped', () => {
  assert.equal(defaults.controlStyle, 'lever')
  assert.equal(defaults.leftHanded, false)
  assert.equal(defaults.touchSize, 'medium')
  assert.ok(defaults.controlOpacity >= 40 && defaults.controlOpacity <= 100)
  assert.equal(defaults.holdSpeed, true)
  assert.equal(defaults.steerHold, false)
  const s = sanitize({ controlStyle: 'x', leftHanded: 'yes', touchSize: 'huge', controlOpacity: 5, holdSpeed: 3, steerHold: true })
  assert.equal(s.controlStyle, 'lever')
  assert.equal(s.leftHanded, false)
  assert.equal(s.touchSize, 'medium')
  assert.equal(s.controlOpacity, 40)
  assert.equal(s.holdSpeed, true)
  assert.equal(s.steerHold, true)
  assert.equal(sanitize({ controlOpacity: 500 }).controlOpacity, 100)
  assert.equal(sanitize({ controlStyle: 'classic' }).controlStyle, 'classic')
  assert.equal(sanitize({ touchSize: 'large' }).touchSize, 'large')
})

test('13A: settings saved before 13A keep every old choice and gain the new defaults', () => {
  const old = {
    quality: 'potato', showFps: true, volume: 35, uiSounds: false, sensitivity: 1.4, invertY: true, shake: false,
    lightning: false, encounters: false, vibrate: false, radar: false, camera: 'bridge', boat: 'pinisi', weather: 'calm',
    horizon: false, lang: 'en', difficulty: 'mudah',
  }
  const m = memory({ [settingsKey]: JSON.stringify(old) })
  const s = new SettingsStore(m.read, m.write).value
  for (const [k, v] of Object.entries(old)) assert.equal(s[k], v, k)
  assert.equal(s.controlStyle, 'lever')
  assert.equal(s.leftHanded, false)
  assert.equal(s.holdSpeed, true)
  // and they survive a reload after the player changes them
  const a = new SettingsStore(m.read, m.write)
  a.set({ controlStyle: 'classic', leftHanded: true, touchSize: 'large', controlOpacity: 60 })
  const b = new SettingsStore(m.read, m.write).value
  assert.equal(b.controlStyle, 'classic')
  assert.equal(b.leftHanded, true)
  assert.equal(b.touchSize, 'large')
  assert.equal(b.controlOpacity, 60)
  assert.equal(b.volume, 35)
})

test('13B: the ship name is trimmed, short, free of control characters and defaults to empty', () => {
  assert.equal(sanitize({}).shipName, '')
  assert.equal(sanitize({ shipName: '  Bintang Timur  ' }).shipName, 'Bintang Timur')
  assert.equal(sanitize({ shipName: 'x'.repeat(60) }).shipName.length, 24)
  assert.equal(sanitize({ shipName: 'a\u0000b\nc' }).shipName, 'abc')
  assert.equal(sanitize({ shipName: 12 }).shipName, '')
  // settings saved before 13B load with an empty ship name and keep everything else
  const old = sanitize({ quality: 'high', volume: 40, controlStyle: 'classic' })
  assert.equal(old.shipName, '')
  assert.equal(old.quality, 'high')
  assert.equal(old.volume, 40)
})
