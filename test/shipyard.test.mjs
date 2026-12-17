import assert from 'node:assert/strict'
import test from 'node:test'
import { bottleCoins, clampCoins, comboCoins, missionCoins } from '../src/game/coins.ts'
import { defaultLook, hullLooks, resolveLook, sailLooks, sanitizeLook, totalStars } from '../src/game/cosmetics.ts'
import { buy, fullPrice, gearOf, nextPrice, noUpgrades, partIds, perTier, sanitizeUpgrades, tierPrices } from '../src/game/upgrades.ts'
import { addCoins, buyUpgrade, chooseLook, emptyProgress, hasProgress, recordResult, sanitizeProgress } from '../src/game/progress.ts'
import { collection } from '../src/edu/collection.ts'
import { sailForce, sailPush, deadAngle } from '../src/simulation/wind.ts'
import { Power, engineDrain } from '../src/simulation/power.ts'
import { missions } from '../src/game/missions.ts'

test('prices come from one table: 150, 350 and 700 for every part', () => {
  assert.deepEqual([...tierPrices], [150, 350, 700])
  for (const part of partIds) {
    const u = noUpgrades()
    assert.equal(nextPrice(u, part), 150)
    u[part] = 1
    assert.equal(nextPrice(u, part), 350)
    u[part] = 2
    assert.equal(nextPrice(u, part), 700)
    u[part] = 3
    assert.equal(nextPrice(u, part), null)
  }
  assert.equal(fullPrice, 4 * 1200)
})

test('base boat: the gear is neutral, so the numbers every mission was balanced for do not move', () => {
  const g = gearOf(noUpgrades())
  assert.deepEqual(g, { sailGain: 1, deadTrim: 0, hullDamage: 1, batteryCapacity: 1, solarCharge: 1, radarBonus: 0, eagleBonus: 0 })
  const wind = { from: 0.5, speed: 8, gust: 1 }
  for (const heading of [0, 0.3, 1, 2, 3]) {
    for (const assist of [0, 0.5, 1]) assert.deepEqual(sailPush(wind, heading, assist), sailPush(wind, heading, assist, { gain: g.sailGain, trim: g.deadTrim }))
  }
  const base = new Power(0.5)
  const same = new Power(0.5)
  same.capacity = g.batteryCapacity
  same.charge = g.solarCharge
  base.update(1, { load: 0, calm: 0.5 })
  same.update(1, { load: 0, calm: 0.5 })
  assert.equal(base.battery, same.battery)
})

test('each tier adds exactly what the table says', () => {
  const full = gearOf({ layar: 3, lambung: 3, baterai: 3, lampu: 3 })
  assert.ok(Math.abs(full.sailGain - (1 + 3 * perTier.layar.gain)) < 1e-12)
  assert.ok(Math.abs(full.deadTrim - (9 * Math.PI) / 180) < 1e-12)
  assert.ok(Math.abs(full.hullDamage - 0.7) < 1e-12)
  assert.ok(Math.abs(full.batteryCapacity - 1.6) < 1e-12)
  assert.ok(Math.abs(full.solarCharge - 1.45) < 1e-12)
  assert.equal(full.radarBonus, 300)
  assert.equal(full.eagleBonus, 15)
  assert.ok(gearOf({ layar: 1, lambung: 0, baterai: 0, lampu: 0 }).sailGain > 1.059)
})

test('the Woven Sail narrows the dead zone by 3° per tier and pushes harder, never the other way', () => {
  for (let tier = 1; tier <= 3; tier++) {
    const trim = (tier * 3 * Math.PI) / 180
    assert.ok(Math.abs(deadAngle(0) - deadAngle(0, trim) - trim) < 1e-9)
    for (const twa of [0.5, 0.8, 1.2, 1.6, 2.4, 3]) assert.ok(sailForce(twa, 0, trim) >= sailForce(twa, 0) - 1e-12, `twa ${twa}`)
    const wind = { from: 0, speed: 8, gust: 0 }
    assert.ok(sailPush(wind, 0.9, 0, { gain: 1 + 0.06 * tier, trim }).push > sailPush(wind, 0.9, 0).push)
  }
  // Heading straight into the wind still gives nothing: the dead zone never vanishes.
  assert.equal(sailForce(0, 0, (9 * Math.PI) / 180), 0)
  assert.ok(deadAngle(1, 1) > 0.2)
})

test('the Solar Battery lasts longer under the engine and charges faster', () => {
  const base = new Power(1)
  const strong = new Power(1)
  strong.capacity = 1.6
  strong.setMode('engine')
  base.setMode('engine')
  base.update(10, { load: 1, calm: 0 })
  strong.update(10, { load: 1, calm: 0 })
  assert.ok(Math.abs(1 - base.battery - 10 * engineDrain) < 1e-12)
  assert.ok(Math.abs(1 - strong.battery - (10 * engineDrain) / 1.6) < 1e-12)
  const a = new Power(0.2)
  const b = new Power(0.2)
  b.charge = 1.45
  a.update(10, { load: 0, calm: 0.5 })
  b.update(10, { load: 0, calm: 0.5 })
  assert.ok(Math.abs(b.battery - 0.2 - (a.battery - 0.2) * 1.45) < 1e-12)
})

test('buy: takes the exact price, one tier at a time, refuses when poor or maxed', () => {
  let w = { coins: 1000, upgrades: noUpgrades() }
  w = buy(w, 'layar')
  assert.deepEqual(w, { coins: 850, upgrades: { ...noUpgrades(), layar: 1 } })
  assert.equal(buy({ coins: 349, upgrades: w.upgrades }, 'layar'), null)
  w = buy({ coins: 350, upgrades: w.upgrades }, 'layar')
  assert.deepEqual(w, { coins: 0, upgrades: { ...noUpgrades(), layar: 2 } })
  assert.equal(buy({ coins: 99999, upgrades: { ...noUpgrades(), lampu: 3 } }, 'lampu'), null)
  assert.equal(buy({ coins: 0, upgrades: noUpgrades() }, 'lambung'), null)
})

test('coins: stars 50/100/150, score ÷ 50, bottles 25, combo ×5 50', () => {
  assert.equal(missionCoins(1, 0), 50)
  assert.equal(missionCoins(2, 0), 100)
  assert.equal(missionCoins(3, 0), 150)
  assert.equal(missionCoins(3, 1234), 150 + 24)
  assert.equal(missionCoins(0, 49), 0)
  assert.equal(missionCoins(9, -5), 150)
  assert.equal(missionCoins(NaN, NaN), 0)
  assert.equal(bottleCoins, 25)
  assert.equal(comboCoins, 50)
  assert.equal(clampCoins(-4), 0)
  assert.equal(clampCoins('x'), 0)
  assert.equal(clampCoins(1e12), 999999)
  assert.equal(clampCoins(12.9), 12)
})

test('sanitizeProgress accepts coins, upgrades and cosmetics; old saves stay readable', () => {
  const old = sanitizeProgress({ unlocked: 3, best: { 'lepas-tambat': { stars: 2, time: 90 } } })
  assert.equal(old.coins, 0)
  assert.deepEqual(old.upgrades, noUpgrades())
  assert.deepEqual(old.cosmetics, defaultLook())
  assert.equal(old.unlocked, 3)
  const p = sanitizeProgress({ coins: 321, upgrades: { layar: 2, lambung: 9, baterai: -1, lampu: 'x', kapal: 3 }, cosmetics: { sail: 'songket', hull: 'tidak-ada' } })
  assert.equal(p.coins, 321)
  assert.deepEqual(p.upgrades, { layar: 2, lambung: 3, baterai: 0, lampu: 0 })
  assert.deepEqual(p.cosmetics, { sail: 'songket', hull: 'kayu' })
  assert.equal(sanitizeProgress({ coins: 'banyak', upgrades: 5, cosmetics: null }).coins, 0)
  assert.deepEqual(sanitizeUpgrades(null), noUpgrades())
  assert.deepEqual(sanitizeLook(7), defaultLook())
  const round = sanitizeProgress(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(round, p)
})

test('progress helpers: coins, purchases and choices survive a finished mission', () => {
  let p = addCoins(emptyProgress(), 400)
  assert.equal(p.coins, 400)
  assert.equal(addCoins(p, -9999).coins, 0)
  assert.equal(hasProgress(p), true)
  p = buyUpgrade(p, 'layar')
  assert.equal(p.coins, 250)
  assert.equal(p.upgrades.layar, 1)
  assert.equal(buyUpgrade(p, 'layar'), p, 'too poor for tier 2: unchanged')
  p = chooseLook(p, 'sail', 'tenun')
  p = chooseLook(p, 'hull', 'nonsense')
  assert.deepEqual(p.cosmetics, { sail: 'tenun', hull: 'kayu' })
  const after = recordResult(p, 'lepas-tambat', 1, 3, 100, { score: 900, goals: [true, true, true] })
  assert.equal(after.coins, 250)
  assert.equal(after.upgrades.layar, 1)
  assert.deepEqual(after.cosmetics, p.cosmetics)
})

test('cosmetics open with total stars; a locked choice falls back to the plain look', () => {
  assert.equal(totalStars({ a: { stars: 3 }, b: { stars: 2 } }), 5)
  assert.equal(totalStars({}), 0)
  assert.deepEqual(sailLooks.map((s) => s.stars), [0, 10, 18, 24])
  assert.ok(hullLooks.length >= 3 && hullLooks[0].stars === 0)
  assert.equal(resolveLook({ sail: 'kawung', hull: 'biru' }, 9).sail.id, 'polos')
  assert.equal(resolveLook({ sail: 'kawung', hull: 'biru' }, 9).hull.id, 'kayu', 'blue needs 14 stars')
  assert.equal(resolveLook({ sail: 'tenun', hull: 'merah' }, 10).sail.id, 'tenun')
  assert.equal(resolveLook({ sail: 'tenun', hull: 'merah' }, 10).hull.id, 'merah')
  assert.equal(resolveLook({ sail: 'kawung', hull: 'hijau' }, 99).sail.pattern, 3)
  assert.equal(resolveLook({ sail: '???', hull: '???' }, 99).sail.id, 'polos')
  // Patterns are numbered 0..3 for the shader and are all different.
  assert.equal(new Set(sailLooks.map((s) => s.pattern)).size, sailLooks.length)
})

test('collection counts every card once and never exceeds the total', () => {
  const c = collection({ journal: ['kartu:a', 'kartu:a', 'kartu:b', 'whale', 'rogue', 'ngawur'], nature: ['fog', 'fog', 'ship'], biotaKnown: 3, bottleTotal: 8, biotaTotal: 10, natureTotal: 8 })
  assert.deepEqual(c.parts.map((p) => p.have), [2, 2, 3, 2])
  assert.equal(c.have, 9)
  assert.equal(c.total, 8 + 8 + 10 + 4)
  const over = collection({ journal: Array.from({ length: 50 }, (_, i) => `kartu:${i}`), nature: [], biotaKnown: 99, bottleTotal: 8, biotaTotal: 10, natureTotal: 8 })
  assert.equal(over.parts[0].have, 8)
  assert.equal(over.parts[2].have, 10)
  const empty = collection({ journal: [], nature: [], biotaKnown: 0, bottleTotal: 0, biotaTotal: 0, natureTotal: 0 })
  assert.equal(empty.have, 0)
})

test('one good run buys a first upgrade, so the shipyard is reachable without grinding', () => {
  assert.ok(missionCoins(3, 800) >= tierPrices[0])
  assert.ok(missionCoins(1, 300) < tierPrices[0] + 1)
  assert.ok(missions.length >= 8)
})
