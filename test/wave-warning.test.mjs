import test from 'node:test'
import assert from 'node:assert/strict'
import { WaveWatcher, waveEta, warningSeconds, waveSpeed, throughBonus } from '../src/game/wave-warning.ts'
import { Cargo, cargoLoss } from '../src/game/cargo.ts'
import { Hull, hullRules } from '../src/game/hull.ts'

const deg = (d) => (d * Math.PI) / 180

test('the crest is expected in -d / (wave speed + our speed towards it)', () => {
  // wave comes from the bow (bearing 0), we head straight into it at 15 m/s: closing 29 + 15
  const eta = waveEta({ d: -440, active: true, bearing: 0 }, { heading: 0, speed: 15 })
  assert.ok(Math.abs(eta - 10) < 1e-9, String(eta))
  // heading away from it: closing 29 - 15
  const away = waveEta({ d: -140, active: true, bearing: 0 }, { heading: Math.PI, speed: 15 })
  assert.ok(Math.abs(away - 10) < 1e-9)
  assert.equal(waveEta({ d: 10, active: true, bearing: 0 }, { heading: 0, speed: 15 }), null, 'already past')
  assert.equal(waveEta({ d: -100, active: false, bearing: 0 }, { heading: 0, speed: 15 }), null)
  assert.equal(waveSpeed, 29)
})

test('a warning comes once, 6 seconds ahead, with the side the wave comes from', () => {
  const w = new WaveWatcher()
  const boat = { heading: 0, speed: 0 }
  const seen = []
  // the crest closes at 29 m/s from 600 m away
  for (let t = 0, d = -600; d < 100; t += 0.1, d += 2.9) {
    for (const e of w.update(0.1, { d, active: true, bearing: deg(40) }, boat)) seen.push({ e, d })
  }
  const warns = seen.filter((s) => s.e.type === 'warning')
  assert.equal(warns.length, 1)
  assert.ok(Math.abs(-warns[0].d / 29 - warningSeconds) < 0.4, `warned at ${-warns[0].d / 29}s`)
  assert.ok(Math.abs(warns[0].e.rel - deg(40)) < 1e-9, 'the wave is 40° to starboard')
  assert.equal(warningSeconds, 6)
})

test('heading into the crest (35° or less) at the moment it arrives is "Tembus ombak" (+100)', () => {
  const run = (heading) => {
    const w = new WaveWatcher()
    let out = null
    for (let d = -40; d < 40; d += 2.9) {
      for (const e of w.update(0.1, { d, active: true, bearing: 0 }, { heading, speed: 10 })) if (e.type === 'passed') out = e
    }
    return out
  }
  assert.equal(run(deg(20)).into, true)
  assert.equal(run(deg(-30)).into, true)
  assert.equal(run(deg(60)).into, false)
  assert.equal(run(deg(90)).into, false)
  assert.equal(throughBonus, 100)
})

test('each wave is reported once; a new one after it has gone', () => {
  const w = new WaveWatcher()
  let passes = 0
  for (const wave of [1, 2]) {
    for (let d = -300; d < 60; d += 5) for (const e of w.update(0.1, { d, active: true, bearing: 0 }, { heading: 0, speed: 10 })) if (e.type === 'passed') passes++
    w.update(0.1, { d: 0, active: false, bearing: 0 }, { heading: 0, speed: 10 })
  }
  assert.equal(passes, 2)
})

test('cargo loses slam × 15 on hard slams only and stops at 0', () => {
  assert.equal(cargoLoss(0.4), 0)
  assert.equal(cargoLoss(0.5), 0)
  assert.ok(Math.abs(cargoLoss(0.8) - 12) < 1e-9)
  const c = new Cargo()
  assert.equal(c.value, 100)
  c.hit(0.8)
  assert.ok(Math.abs(c.value - 88) < 1e-9)
  for (let i = 0; i < 20; i++) c.hit(1)
  assert.equal(c.value, 0)
  c.reset()
  assert.equal(c.value, 100)
})

test('Normal and Sulit: the hull does not mend itself; the beam hit is 25', () => {
  assert.equal(hullRules.beamDamage, 25)
  const h = new Hull()
  h.restore(50)
  for (let i = 0; i < 400; i++) h.update(0.1, { slam: 0, roll: 0, speed: 0, crest: false }, { hullDamage: 1, autoRepair: false })
  assert.equal(h.value, 50)
  for (let i = 0; i < 400; i++) h.update(0.1, { slam: 0, roll: 0, speed: 0, crest: false }, { hullDamage: 0.6, autoRepair: true })
  assert.ok(h.value > 50)
  // restoring by a repair kit never goes above 100
  h.restore(90)
  h.restore(Math.min(100, h.value + 25))
  assert.equal(h.value, 100)
})
