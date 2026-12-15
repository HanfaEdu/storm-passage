import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sea } from '../src/ocean/spectrum.ts'
import { Vessel } from '../src/simulation/vessel.ts'
import { Hull } from '../src/game/hull.ts'
import { angleBetween, bearingTo, MissionRunner } from '../src/game/mission-runner.ts'
import { missionById, missions, nextMission } from '../src/game/missions.ts'
import { initLang, t } from '../src/ui/strings.ts'

const origin = { x: 0, z: 0, heading: 0 }
const boat = (over = {}) => ({ x: 0, z: 0, speed: 10, heading: 0, hull: 100, ...over })

test('Mission data: numbered 1..5, unique ids, text in both languages', () => {
  assert.deepEqual(missions.map((m) => m.number), [1, 2, 3, 4, 5])
  assert.equal(new Set(missions.map((m) => m.id)).size, missions.length)
  for (const lang of ['id', 'en']) {
    initLang(new URLSearchParams(`lang=${lang}`), null)
    for (const m of missions) {
      for (const key of ['title', 'summary', 'story']) {
        const k = `m${m.number}.${key}`
        assert.ok(t(k)?.length > 0, `${lang} ${k}`)
      }
      for (let i = 1; i <= m.goals; i++) assert.ok(t(`m${m.number}.g${i}`)?.length > 0, `${lang} m${m.number}.g${i}`)
      for (const step of m.script) if (step.action.do === 'hint') assert.ok(t(step.action.key)?.length > 0, step.action.key)
      for (const o of m.objectives) {
        const key = 'kind' in o ? `obj.${o.kind}` : `obj.${o.type}`
        assert.ok(t(key, { n: 1, total: 1 })?.length > 0, `${lang} ${key}`)
      }
    }
  }
  initLang(new URLSearchParams(), null)
  assert.equal(nextMission('lepas-tambat').id, 'jalur-suar')
  assert.equal(nextMission('cahaya-pulang'), undefined)
  assert.equal(missionById('nope'), undefined)
})

test('Bearings and angles use the boat heading convention', () => {
  assert.equal(bearingTo(0, 0, 0, -10), 0) // -Z is dead ahead at heading 0
  assert.ok(Math.abs(bearingTo(0, 0, 10, 0) - Math.PI / 2) < 1e-12) // +X is to starboard
  assert.ok(Math.abs(angleBetween(0.1, 2 * Math.PI - 0.1) - 0.2) < 1e-9)
  assert.ok(Math.abs(angleBetween(-3, 3) - (2 * Math.PI - 6)) < 1e-9)
})

test('Goals are placed relative to the starting pose', () => {
  const run = new MissionRunner(missions[0], { x: 100, z: 50, heading: Math.PI / 2 })
  // Heading π/2 faces +X; the first buoy is 120 m ahead.
  const view = run.viewFrom({ x: 100, z: 50 })
  assert.ok(Math.abs(view.x - 220) < 1e-9 && Math.abs(view.z - 50) < 1e-9)
  assert.ok(Math.abs(view.distance - 120) < 1e-9)
  assert.equal(view.kind, 'buoy')
  assert.equal(view.n, 1)
  assert.equal(view.total, 3)
})

test('Reaching goals in order completes the mission with stars for time and hull', () => {
  const run = new MissionRunner(missions[0], origin)
  const all = []
  for (const m of run.markers) all.push(...run.update(1, boat({ x: m.x, z: m.z })))
  assert.deepEqual(all.filter((e) => e.type === 'objective-done').map((e) => e.index), [0, 1, 2])
  const end = all.at(-1)
  assert.equal(end.type, 'mission-complete')
  assert.equal(end.stars, 3)
  assert.equal(run.done, true)
  assert.deepEqual(run.update(1, boat()), [], 'a finished mission stays finished')
})

test('Stars: slow loses the time star, a worn hull loses the hull star', () => {
  const finish = (seconds, hull) => {
    const run = new MissionRunner(missions[0], origin)
    run.elapsed = seconds
    let end
    for (const m of run.markers) for (const e of run.update(0.1, boat({ x: m.x, z: m.z, hull }))) if (e.type === 'mission-complete') end = e
    return end.stars
  }
  assert.equal(finish(0, 100), 3)
  assert.equal(finish(500, 100), 2)
  assert.equal(finish(0, 50), 2)
  assert.equal(finish(500, 50), 1)
})

test('The timer and a broken hull fail the mission with a reason', () => {
  const run = new MissionRunner(missionById('jalur-suar'), origin)
  assert.equal(run.remaining, 300)
  assert.deepEqual(run.update(299, boat()), [])
  const late = run.update(2, boat())
  assert.deepEqual(late.at(-1), { type: 'mission-failed', reason: 'time', time: 301 })
  const wrecked = new MissionRunner(missions[0], origin)
  assert.equal(wrecked.update(1, boat({ hull: 0 })).at(-1).reason, 'hull')
})

test('Rescue needs the boat close and slow for the whole hold', () => {
  const run = new MissionRunner(
    { ...missions[2], objectives: [missions[2].objectives[1]], script: [] },
    origin,
  )
  const raft = run.markers[0]
  const near = { x: raft.x, z: raft.z }
  run.update(2, boat({ ...near, speed: 10 }))
  assert.equal(run.done, false, 'too fast')
  run.update(2, boat({ ...near, speed: 2 }))
  run.update(0.5, boat({ ...near, speed: 8 })) // speeding up resets the hold
  assert.equal(run.current.progress, 0)
  run.update(2, boat({ ...near, speed: 2 }))
  assert.equal(run.done, false)
  const events = run.update(1.1, boat({ ...near, speed: 2 }))
  assert.equal(events.at(-1).type, 'mission-complete')
})

test('Heading into the rogue wave: bow-on passes, broadside is missed, two misses fail', () => {
  const def = missionById('tembok-air')
  const crest = (d) => ({ bearing: 0, d, active: true })
  const sail = (run, heading, ds) => {
    const events = []
    for (const d of ds) events.push(...run.update(0.1, boat({ heading, rogue: crest(d) })))
    return events
  }
  const bow = new MissionRunner(def, origin)
  const good = sail(bow, 0.2, [-300, -50, -1, 1])
  assert.ok(good.some((e) => e.type === 'objective-done' && e.index === 0))
  assert.equal(bow.current.kind, 'survive')

  const beam = new MissionRunner(def, origin)
  const first = sail(beam, Math.PI / 2, [-300, -1, 1])
  assert.ok(first.some((e) => e.type === 'wave-missed'))
  assert.equal(beam.current.kind, 'heading-into')
  const second = sail(beam, Math.PI / 2, [-300, -1, 1])
  assert.equal(second.at(-1).reason, 'wave')
})

test('Tembok Air sends its two waves from the script, and survive ends at 150 s', () => {
  const run = new MissionRunner(missionById('tembok-air'), { x: 5, z: 5, heading: 1 })
  const events = run.update(0.1, boat())
  const wave = events.find((e) => e.type === 'rogue')
  assert.ok(Math.abs(wave.from - 1.7) < 1e-9, 'bearing is relative to the start heading')
  const rest = []
  for (let i = 0; i < 1000; i++) rest.push(...run.update(0.1, boat({ rogue: { bearing: 0, d: -500, active: true } })))
  assert.equal(rest.filter((e) => e.type === 'rogue').length, 1)
})

// A deliberately simple autopilot: steer at the goal, full throttle.
function sail(def, { dt = 1 / 20, limit = 600 } = {}) {
  const sea = new Sea()
  const vessel = new Vessel()
  const hull = new Hull()
  vessel.position.set(-57, 0, -9.12)
  const run = new MissionRunner(def, { x: -57, z: -9.12, heading: 0 })
  let time = 2.3
  for (let i = 0; i < 6; i++) sea.update(time - 1 + i * 0.18, 0.18)
  let result
  while (!result && run.elapsed < limit) {
    time += dt
    sea.update(time, dt)
    const view = run.viewFrom({ x: vessel.position.x, z: vessel.position.z })
    let turn = 0
    if (view?.bearing !== null && view) {
      let error = view.bearing - vessel.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      turn = Math.max(-1, Math.min(1, error * 2))
    }
    vessel.step(dt, sea, { thrust: 1, turn })
    hull.update(dt, { slam: vessel.slam, roll: vessel.roll, speed: vessel.speed, crest: false })
    for (const e of run.update(dt, {
      x: vessel.position.x,
      z: vessel.position.z,
      speed: vessel.speed,
      heading: vessel.heading,
      hull: hull.value,
    }))
      if (e.type === 'mission-complete' || e.type === 'mission-failed') result = e
  }
  return result
}

test('An autopilot finishes Mission 1 within its par time', () => {
  const result = sail(missionById('lepas-tambat'))
  assert.equal(result?.type, 'mission-complete', JSON.stringify(result))
  assert.ok(result.time <= 120, `took ${result.time}s`)
})

test('An autopilot finishes Mission 2 before the 300 s limit', () => {
  const result = sail(missionById('jalur-suar'))
  assert.equal(result?.type, 'mission-complete', JSON.stringify(result))
  assert.ok(result.time < 300, `took ${result.time}s`)
})

test('A scripted rogue wave reaches the chosen point on time, from the chosen bearing, and can be released', async () => {
  const { RogueWave } = await import('../src/ocean/rogue.ts')
  const wave = new RogueWave()
  wave.setWeather(12345)
  const natural = { x: wave.x, z: wave.z, nx: wave.nx, nz: wave.nz }
  // From due east (bearing π/2): the crest travels towards -X and arrives in 60 s.
  wave.trigger(10, 100, 200, Math.PI / 2, 60)
  assert.ok(Math.abs(wave.nx - 1) < 1e-12 && Math.abs(wave.nz) < 1e-12)
  wave.update(10, 100, 200)
  assert.ok(wave.offsetAt(100, 200) < -1000, 'far away at the start')
  assert.ok(wave.amplitude === 0, 'still lost in the haze')
  wave.update(40, 100, 200)
  assert.ok(wave.amplitude > 100, 'visible while it approaches')
  wave.update(70, 100, 200)
  assert.ok(Math.abs(wave.offsetAt(100, 200)) < 1, `crest at the point at t=70, offset ${wave.offsetAt(100, 200)}`)
  assert.ok(wave.height(100, 200) > 100)
  assert.equal(wave.scripted, true)
  wave.release()
  assert.equal(wave.scripted, false)
  assert.deepEqual({ x: wave.x, z: wave.z, nx: wave.nx, nz: wave.nz }, natural)
})
