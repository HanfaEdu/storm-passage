// 13F: more sea life while diving: the choice of what is alive (`selectLife`), fair rarity with pity, and lantern fish.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bigKinds, classOf, habitatHint, lanternFish, lifeChance, luckFrom, pityMax, pityStep, selectLife, shapeOf, spawnsAround, spawnsInCell, stillKinds,
} from '../src/world/reef.ts'
import { depthAt, makeFloor } from '../src/world/seafloor.ts'
import { lifeBudget, presets } from '../src/game/quality.ts'
import { biota, biotaById } from '../src/edu/biota.ts'
import { emptyProgress, migrateProgress, recordDive, recordResult, sanitizeProgress, minDiveLoads } from '../src/game/progress.ts'

const levels = ['potato', 'low', 'medium', 'high']
const budgetOf = (level) => lifeBudget(presets[level])
const spawn = (id, i, n = 1) => ({ id, x: i * 3, y: -10, z: 0, n, radius: 0 })

test('Budget: more kinds on every level, and an instance budget that grows with it', () => {
  assert.deepEqual(levels.map((l) => presets[l].kinds), [8, 10, 12, 12])
  for (let i = 1; i < levels.length; i++) {
    assert.ok(presets[levels[i]].instances >= presets[levels[i - 1]].instances)
    assert.ok(presets[levels[i]].schools >= presets[levels[i - 1]].schools)
  }
  assert.ok(presets.potato.schools >= Math.ceil(0.25 * presets.potato.kinds), 'Sangat Hemat can show its share of schools')
  for (const l of levels) assert.ok(presets[l].perShape <= 200, 'a shape mesh holds 200')
})

test('selectLife: quotas on a known input (still kinds first in distance, big animals last)', () => {
  const stills = ['karang', 'anemon', 'lamun', 'alga', 'kima', 'bintang-laut', 'bulu-babi', 'kepiting'].map((id, i) => spawn(id, i))
  const moving = [spawn('ikan-badut', 9, 2), spawn('cumi-cumi', 10, 4), spawn('ubur-ubur', 11), spawn('gurita', 12), spawn('penyu-hijau', 13), spawn('pari-manta', 14), spawn('ikan-kakatua', 15, 18)]
  const input = [...stills, ...moving]
  const picked = selectLife(input, { kinds: 8, schools: 2, instances: 200, perShape: 80, fish: 20 })
  const kinds = [...new Set(picked.map((s) => s.id))]
  assert.equal(kinds.length, 8)
  assert.ok(kinds.filter((id) => stillKinds.has(id)).length <= 3, 'stills are at most 45% of 8')
  assert.ok(kinds.some((id) => bigKinds.has(id)), 'one big animal even though it is the farthest')
  assert.ok(kinds.filter((id) => classOf({ id, n: id === 'ikan-kakatua' ? 18 : id === 'ikan-badut' ? 2 : id === 'cumi-cumi' ? 4 : 1 }) === 'kawanan').length >= 2, 'at least 25% schools')
})

test('selectLife: the 45% / 25% / big-animal quotas hold on real sea floors at every level', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const f = makeFloor(seed * 7 + 3)
    for (let d = 0; d <= 1000; d += 250) {
      const heading = seed * 2.4
      const found = spawnsAround(f.seed * 131 + 17, Math.cos(heading) * d, Math.sin(heading) * d, (x, z) => depthAt(f, x, z))
      for (const l of levels) {
        const b = budgetOf(l)
        const picked = selectLife(found, b)
        const kinds = [...new Set(picked.map((s) => s.id))]
        const around = new Set(found.map((s) => s.id))
        assert.equal(kinds.length, Math.min(b.kinds, around.size), `${l}: no kind is dropped while there is room`)
        const classes = (c) => kinds.filter((id) => classOf(found.find((s) => s.id === id)) === c).length
        const othersNear = [...around].filter((id) => classOf(found.find((s) => s.id === id)) !== 'diam').length
        if (othersNear >= b.kinds * 0.55) assert.ok(classes('diam') <= Math.floor(0.45 * b.kinds), `${l}: stills ${classes('diam')}`)
        const schoolsNear = [...around].filter((id) => classOf(found.find((s) => s.id === id)) === 'kawanan').length
        assert.ok(classes('kawanan') >= Math.min(schoolsNear, Math.ceil(0.25 * b.kinds)), `${l}: schools ${classes('kawanan')}`)
        if (found.some((s) => bigKinds.has(s.id))) assert.ok(classes('besar') >= 1, `${l}: a big animal`)
      }
    }
  }
})

test('selectLife: the instance budget cuts instances per kind, never kinds', () => {
  const f = makeFloor(5, 0)
  const found = spawnsAround(5 * 131 + 17, 150, 50, (x, z) => depthAt(f, x, z), [{ x: 150, z: 50, radius: 45, health: 'sehat' }])
  const big = selectLife(found, { kinds: 12, schools: 4, instances: 600, perShape: 200, fish: 50 })
  const tight = selectLife(found, { kinds: 12, schools: 4, instances: 60, perShape: 30, fish: 50 })
  const cost = (list) => list.filter((s) => shapeOf[s.id] !== 'plankton').reduce((a, s) => a + (shapeOf[s.id] === 'ikan' ? Math.min(s.n, 50) : s.n), 0)
  assert.equal(new Set(tight.map((s) => s.id)).size, new Set(big.map((s) => s.id)).size, 'the same kinds')
  assert.ok(cost(tight) < cost(big))
  const corals = (list) => list.filter((s) => s.id === 'karang').length
  assert.ok(corals(big) > corals(tight) && corals(tight) >= 1, `coral ${corals(big)} -> ${corals(tight)}`)
  // Per shape: no shape goes over its limit (every kind keeps one group, so allow that floor).
  for (const shape of new Set(tight.map((s) => shapeOf[s.id]))) {
    const total = tight.filter((s) => shapeOf[s.id] === shape && shape !== 'plankton').reduce((a, s) => a + (shape === 'ikan' ? Math.min(s.n, 50) : s.n), 0)
    const floor = new Set(tight.filter((s) => shapeOf[s.id] === shape).map((s) => s.id)).size * 60
    assert.ok(total <= Math.max(30, floor), `${shape} ${total}`)
  }
})

test('selectLife: pinned spawns stay, input is not changed, and the answer is repeatable', () => {
  const f = makeFloor(3, 0)
  const fixed = [{ x: 100, z: -100, radius: 40, health: 'memutih' }]
  const found = spawnsAround(3, 100, -100, (x, z) => depthAt(f, x, z), fixed)
  const before = JSON.stringify(found)
  const pinned = (s) => s.id === 'ikan-kakatua' && !!s.patch
  const a = selectLife(found, { kinds: 8, schools: 1, instances: 40, perShape: 20, fish: 20 }, { pinned })
  const b = selectLife(found, { kinds: 8, schools: 1, instances: 40, perShape: 20, fish: 20 }, { pinned })
  assert.equal(JSON.stringify(found), before)
  assert.deepEqual(a, b)
  const kakatua = a.find(pinned)
  assert.ok(kakatua, 'the parrotfish of the plot stay (the census counts them)')
  assert.equal(kakatua.n, found.find(pinned).n, 'and their number is not cut')
})

test('selectLife: kinds named in `prefer` come first inside their class', () => {
  const input = [spawn('pari-manta', 0), spawn('hiu-paus', 1), spawn('dugong', 2)]
  const picked = selectLife(input, { kinds: 1, schools: 1, instances: 100, perShape: 100, fish: 20 }, { prefer: new Set(['dugong']) })
  assert.deepEqual(picked.map((s) => s.id), ['dugong'])
})

test('Rarity: the chance is rarityChance once (times the habitat), plus the pity, never above 95%', () => {
  const half = lifeChance('kima', 'terbuka') // no habitat entry: the plain rarity of "jarang" = 0.5
  assert.equal(half, 0.5)
  assert.equal(lifeChance('dugong', 'lamun'), +(0.22 * 1.2).toFixed(10) || 0.22 * 1.2)
  assert.ok(lifeChance('dugong', 'lamun') > lifeChance('dugong', 'terbuka'), 'seagrass suits the dugong better')
  assert.ok(lifeChance('penyu-sisik', 'sehat') > lifeChance('penyu-sisik', 'memutih'), 'a healthy reef suits the hawksbill turtle')
  assert.ok(lifeChance('pari-manta', 'terbuka') > lifeChance('pari-manta', 'lamun'), 'open water suits the manta')
  assert.equal(lifeChance('hiu-paus', 'terbuka', 0.15), lifeChance('hiu-paus', 'terbuka') + 0.15)
  assert.equal(lifeChance('hiu-paus', 'terbuka', 5), 0.95)
  for (const b of biota) for (const h of ['sehat', 'memutih', 'lamun', 'terbuka']) {
    const p = lifeChance(b.id, h)
    assert.ok(p > 0 && p <= 0.95, `${b.id} ${h} ${p}`)
  }
})

test('Pity: luckFrom is +15% per missed dive, at most pityMax dives, and unknown values are ignored', () => {
  assert.deepEqual(luckFrom(undefined), {})
  const luck = luckFrom({ dugong: 2, 'penyu-sisik': 99, alga: 0 })
  assert.equal(luck.dugong, 2 * pityStep)
  assert.equal(luck['penyu-sisik'], pityMax * pityStep)
  assert.equal(luck.alga, undefined)
})

test('Pity: luck changes whether a kind appears, but never where anything else is', () => {
  const f = makeFloor(11, 0)
  const d = (x, z) => depthAt(f, x, z)
  let extra = 0
  for (let cx = -3; cx <= 3; cx++) for (let cz = -3; cz <= 3; cz++) {
    const plain = spawnsInCell(11, cx, cz, d)
    const lucky = spawnsInCell(11, cx, cz, d, [], { luck: { dugong: 0.9, 'penyu-sisik': 0.9, 'pari-manta': 0.9, 'hiu-paus': 0.9 } })
    const same = (s) => !['dugong', 'penyu-sisik', 'pari-manta', 'hiu-paus'].includes(s.id)
    assert.deepEqual(lucky.filter(same), plain.filter(same), 'everything else stays where it was')
    for (const s of plain) assert.ok(lucky.some((q) => q.id === s.id && q.x === s.x && q.z === s.z), 'luck only adds')
    extra += lucky.length - plain.length
  }
  assert.ok(extra > 0, 'luck brings rare animals')
  // The same luck gives the same sea (a census of one dive stays the same).
  assert.deepEqual(spawnsInCell(11, 1, 1, d, [], { luck: { dugong: 0.3 } }), spawnsInCell(11, 1, 1, d, [], { luck: { dugong: 0.3 } }))
})

test('Pity in progress: recordDive counts misses, resets a kind that was seen, caps, and ignores a short dip', () => {
  const ids = ['dugong', 'penyu-sisik', 'karang']
  let p = emptyProgress()
  assert.deepEqual(p.biotaMiss, {})
  assert.equal(recordDive(p, ids, new Set(), minDiveLoads - 1), p, 'a short dive changes nothing')
  p = recordDive(p, ids, new Set(['karang']), minDiveLoads)
  assert.deepEqual(p.biotaMiss, { dugong: 1, 'penyu-sisik': 1 })
  p = recordDive(p, ids, new Set(['dugong']), 5)
  assert.deepEqual(p.biotaMiss, { 'penyu-sisik': 2, karang: 1 })
  for (let i = 0; i < 20; i++) p = recordDive(p, ids, new Set(), 5)
  assert.equal(p.biotaMiss.dugong, pityMax)
})

test('Pity in progress: old saves migrate, bad values are cleaned, and results and dives keep it', () => {
  const old = JSON.parse(JSON.stringify(emptyProgress()))
  delete old.biotaMiss
  assert.deepEqual(sanitizeProgress(old).biotaMiss, {})
  const dirty = sanitizeProgress({ ...old, biotaMiss: { dugong: 3.7, a: -1, b: 'x', c: Infinity, d: 99, e: null } })
  assert.deepEqual(dirty.biotaMiss, { dugong: 3, d: pityMax })
  assert.deepEqual(sanitizeProgress({ ...old, biotaMiss: 'nope' }).biotaMiss, {})
  const kept = recordResult({ ...emptyProgress(), biotaMiss: { dugong: 4 } }, 'lepas-tambat', 1, 3, 50)
  assert.deepEqual(kept.biotaMiss, { dugong: 4 })
  const again = JSON.parse(JSON.stringify(kept))
  assert.deepEqual(sanitizeProgress(again).biotaMiss, { dugong: 4 })
})

test('Lantern fish: a bright school at 10-40 m on night missions, a few dim ones on the deepest floor by day', () => {
  const f = makeFloor(2, 0)
  const d = (x, z) => depthAt(f, x, z)
  let night = 0
  let day = 0
  for (let cx = -8; cx <= 8; cx++) for (let cz = -8; cz <= 8; cz++) {
    for (const s of spawnsInCell(2, cx, cz, d, [], { night: true }).filter((q) => q.id === 'ikan-lentera')) {
      night++
      assert.equal(s.glow, 1)
      assert.equal(s.n, lanternFish.night)
      assert.ok(-s.y >= 10 && -s.y <= 40, `night depth ${-s.y}`)
    }
    for (const s of spawnsInCell(2, cx, cz, d).filter((q) => q.id === 'ikan-lentera')) {
      day++
      assert.equal(s.glow, 0.25)
      assert.equal(s.n, lanternFish.day)
      assert.ok(-s.y >= 45 && d(s.x, s.z) > 50, `day depth ${-s.y} over ${d(s.x, s.z)}`)
    }
  }
  assert.ok(night > 3, `night schools ${night}`)
  assert.ok(day >= 1, `day schools ${day}`)
  assert.ok(lanternFish.day < lanternFish.night)
  assert.match(biotaById('ikan-lentera').tahukahKamu, /malam hari/)
})

test('Night changes only the lantern fish: the rest of a cell is the same', () => {
  const f = makeFloor(4, 0)
  const d = (x, z) => depthAt(f, x, z)
  for (let cx = -4; cx <= 4; cx++) for (let cz = -4; cz <= 4; cz++) {
    const rest = (list) => list.filter((s) => s.id !== 'ikan-lentera')
    assert.deepEqual(rest(spawnsInCell(4, cx, cz, d, [], { night: true })), rest(spawnsInCell(4, cx, cz, d)))
  }
})

test('Habitat hints: every kind says where to look, the lantern fish only at night, the whale on its mission', () => {
  for (const b of biota) {
    const h = habitatHint(b.id)
    assert.ok(h.when === 'mission' ? b.id === 'paus' : h.places.length >= 1 && h.places.length <= 2, b.id)
  }
  assert.equal(habitatHint('ikan-lentera').when, 'night')
  assert.deepEqual(habitatHint('dugong').places, ['lamun'])
  assert.equal(habitatHint('paus').when, 'mission')
})

test('Census of a dive (bench:biota): every level reaches the 13F targets', () => {
  const counts = {}
  for (const l of levels) counts[l] = { kinds: 0, points: 0, movers: [], seen: new Set(), sisik: 0, hijau: 0, dugong: 0 }
  const moving = new Set(['ikan', 'penyu', 'pari', 'ubur', 'sefalopoda', 'mamalia'])
  for (let seed = 1; seed <= 20; seed++) {
    const f = makeFloor(seed * 7 + 3)
    const heading = seed * 2.399963
    const dive = Object.fromEntries(levels.map((l) => [l, new Set()]))
    for (let m = 0; m <= 1000; m += 100) {
      const found = spawnsAround(f.seed * 131 + 17, Math.cos(heading) * m, Math.sin(heading) * m, (x, z) => depthAt(f, x, z))
      for (const l of levels) {
        const picked = selectLife(found, budgetOf(l))
        const ids = new Set(picked.map((s) => s.id))
        counts[l].kinds += ids.size
        counts[l].points++
        counts[l].movers.push(new Set(picked.filter((s) => moving.has(shapeOf[s.id])).map((s) => s.id)).size)
        for (const id of ids) { counts[l].seen.add(id); dive[l].add(id) }
      }
    }
    for (const l of levels) for (const k of ['sisik', 'hijau', 'dugong']) if (dive[l].has({ sisik: 'penyu-sisik', hijau: 'penyu-hijau', dugong: 'dugong' }[k])) counts[l][k]++
  }
  const target = { potato: 8, low: 10, medium: 12, high: 12 }
  for (const l of levels) {
    const c = counts[l]
    // Open water holds ten kinds at most, so one point in the trench can fall one short of 12: the mean must still round to the target.
    assert.ok(c.kinds / c.points >= target[l] - 0.05, `${l}: ${c.kinds / c.points} kinds`)
    assert.ok(Math.min(...c.movers) >= 3 && c.movers.reduce((a, b) => a + b) / c.movers.length >= 3, `${l}: moving kinds`)
    assert.ok(c.seen.size >= 24, `${l}: ${c.seen.size} species seen`)
    for (const k of ['sisik', 'hijau', 'dugong']) assert.ok(c[k] >= 5, `${l}: ${k} ${c[k]}/20`)
  }
})
