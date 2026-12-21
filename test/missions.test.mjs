import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sea } from '../src/ocean/spectrum.ts'
import { Vessel } from '../src/simulation/vessel.ts'
import { Hull } from '../src/game/hull.ts'
import { angleBetween, bearingTo, MissionRunner } from '../src/game/mission-runner.ts'
import { features, isPlayable, missionById, missions, nextMission, unlockAfter } from '../src/game/missions.ts'
import { initLang, t } from '../src/ui/strings.ts'

const origin = { x: 0, z: 0, heading: 0 }
const boat = (over = {}) => ({ x: 0, z: 0, speed: 10, heading: 0, hull: 100, ...over })

test('Mission data: sixteen missions with their own numbers, unique ids, text in both languages', () => {
  assert.deepEqual(missions.map((m) => m.number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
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
  assert.equal(nextMission('lepas-tambat').id, 'cari-pelampung')
  assert.equal(nextMission('pulang-sebelum-badai').id, 'bintang-penunjuk')
  assert.equal(nextMission('bintang-penunjuk').id, 'peta-gema')
  assert.equal(nextMission('sensus-terumbu').id, 'antar-rempah')
  assert.equal(nextMission('turun-ke-palung'), undefined)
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

test('Reaching goals in order completes the mission with three named goals', () => {
  const run = new MissionRunner(missions[0], origin)
  const all = []
  for (const m of run.markers) all.push(...run.update(1, boat({ x: m.x, z: m.z })))
  assert.deepEqual(all.filter((e) => e.type === 'objective-done').map((e) => e.index), [0, 1, 2])
  const end = all.at(-1)
  assert.equal(end.type, 'mission-complete')
  assert.equal(end.stars, 3)
  assert.deepEqual(end.goals, [true, true, true])
  assert.ok(end.score >= 1000, 'the score is part of the result')
  assert.equal(run.done, true)
  assert.deepEqual(run.update(1, boat()), [], 'a finished mission stays finished')
})

test('Stars: slow loses the time goal, a worn hull loses the mission goal (hull 70)', () => {
  const finish = (seconds, hull) => {
    const run = new MissionRunner(missions[0], origin)
    run.elapsed = seconds
    let end
    for (const m of run.markers) for (const e of run.update(0.1, boat({ x: m.x, z: m.z, hull }))) if (e.type === 'mission-complete') end = e
    return end
  }
  assert.equal(finish(0, 100).stars, 3)
  assert.equal(finish(500, 100).stars, 2)
  assert.deepEqual(finish(500, 100).goals, [true, false, true])
  assert.equal(finish(0, 69).stars, 2)
  assert.deepEqual(finish(0, 69).goals, [true, true, false])
  assert.equal(finish(500, 69).stars, 1)
  assert.equal(finish(0, 70).stars, 3, 'exactly 70 is enough')
})

test('The star goals and the score count the quiz answers the caller reports', () => {
  const def = missionById('jarak-petir')
  assert.equal(def.bonus.kind, 'quiz-first-try')
  const finish = (firstTry, combo, difficulty = 'mudah') => {
    const run = new MissionRunner(
      { ...def, objectives: [{ type: 'reach', kind: 'buoy', at: { fwd: 10, right: 0 }, radius: 18 }] },
      origin,
      { quizStats: () => ({ firstTry, combo }), difficulty },
    )
    run.elapsed = 1000
    return run.update(0.1, boat({ x: 0, z: -10, hull: 100 })).find((e) => e.type === 'mission-complete')
  }
  assert.deepEqual(finish(def.bonus.min, 2).goals, [true, false, true])
  assert.deepEqual(finish(def.bonus.min - 1, 0).goals, [true, false, false])
  const low = finish(def.bonus.min, 0)
  const high = finish(def.bonus.min, 3)
  assert.equal(high.score - low.score, 150, 'each combo step is 50 points')
  assert.ok(finish(def.bonus.min, 0, 'sulit').score > low.score)
})

test('No-assist goal: asking for navigation help loses it', () => {
  const def = { ...missionById('cari-pelampung'), objectives: [{ type: 'coordinate', kind: 'buoy', at: { north: 50, east: 0 }, radius: 28 }] }
  const play = (ask) => {
    const run = new MissionRunner(def, origin)
    if (ask) {
      assert.equal(run.action, 'assist')
      run.act()
      assert.equal(run.assistUsed, true)
    } else assert.equal(run.assistUsed, false)
    run.elapsed = 1
    return run.update(0.1, boat({ x: 0, z: -50 })).find((e) => e.type === 'mission-complete')
  }
  assert.equal(def.bonus.kind, 'no-assist')
  assert.deepEqual(play(false).goals, [true, true, true])
  assert.deepEqual(play(true).goals, [true, true, false])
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
    { ...missionById('sinyal-darurat'), objectives: [missionById('sinyal-darurat').objectives[1]], script: [] },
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
  // 12F: a true/false lightning question comes between the wave and the long wait.
  assert.equal(bow.current.kind, 'quiz')
  bow.quizDone()
  bow.update(0.1, boat())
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

// A deliberately simple autopilot: steer at the goal, full throttle. It answers
// every question right and does the thunder count the way a good student would.
function sail(def, { dt = 1 / 20, limit = 600, heading = 0 } = {}) {
  const sea = new Sea()
  const vessel = new Vessel()
  const hull = new Hull()
  vessel.position.set(-57, 0, -9.12)
  const run = new MissionRunner(def, { x: -57, z: -9.12, heading })
  let time = 2.3
  for (let i = 0; i < 6; i++) sea.update(time - 1 + i * 0.18, 0.18)
  let result
  const seen = []
  let thunderHeard = false
  while (!result && run.elapsed < limit) {
    time += dt
    sea.update(time, dt)
    const view = run.viewFrom({ x: vessel.position.x, z: vessel.position.z })
    let turn = 0
    // The coordinate is written on screen, so the player knows where to go.
    if (view && view.x !== undefined && (view.bearing !== null || view.coord)) {
      const bearing = view.bearing ?? bearingTo(vessel.position.x, vessel.position.z, view.x, view.z)
      let error = bearing - vessel.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      turn = Math.max(-1, Math.min(1, error * 2))
    }
    vessel.step(dt, sea, { thrust: 1, turn })
    hull.update(dt, { slam: vessel.slam, roll: vessel.roll, speed: vessel.speed, crest: false })
    const action = run.action
    if (action === 'call' || action === 'start' || (action === 'stop' && thunderHeard)) {
      run.act()
      if (action === 'stop') thunderHeard = false
    }
    for (const e of run.update(dt, {
      x: vessel.position.x,
      z: vessel.position.z,
      speed: vessel.speed,
      heading: vessel.heading,
      hull: hull.value,
    })) {
      seen.push(e)
      if (e.type === 'quiz' || e.type === 'gate-quiz' || e.type === 'field-quiz' || e.type === 'strait') run.quizDone()
      if (e.type === 'thunder') thunderHeard = true
      if (e.type === 'mission-complete' || e.type === 'mission-failed') result = e
    }
  }
  return { ...(result ?? { type: 'timeout' }), events: seen }
}

test('An autopilot finishes Mission 1 within its par time', () => {
  const result = sail(missionById('lepas-tambat'))
  assert.equal(result?.type, 'mission-complete', JSON.stringify(result))
  assert.ok(result.time <= 120, `took ${result.time}s`)
})

test('An autopilot finishes Mission 3 (Jalur Suar) before the 300 s limit and meets its question', () => {
  const result = sail(missionById('jalur-suar'))
  assert.equal(result?.type, 'mission-complete', JSON.stringify(result))
  assert.ok(result.time < 300, `took ${result.time}s`)
  assert.deepEqual(result.events.filter((e) => e.type === 'gate-quiz').map((e) => e.id), ['kompas-4'])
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

// ── Campaign of eight (11C) ──

import { readdirSync, readFileSync } from 'node:fs'
import { countAccepted, soundSpeed, thunderDelay, thunderQuestion } from '../src/edu/thunder.ts'
import { QuizSession, validateTopic } from '../src/edu/quiz.ts'
import { formatCoordinate } from '../src/game/nav.ts'
import { emptyProgress, migrateProgress, recordResult } from '../src/game/progress.ts'

const bankDir = new URL('../src/edu/soal/', import.meta.url)
const bank = readdirSync(bankDir)
  .filter((n) => n.endsWith('.json'))
  .flatMap((n) => JSON.parse(readFileSync(new URL(n, bankDir), 'utf8')).soal)

test('Every question a mission asks exists in the bank, and the bank stays valid', () => {
  const ids = new Set(bank.map((q) => q.id))
  for (const m of missions)
    for (const o of m.objectives) {
      if (o.type === 'quiz' && o.id) assert.ok(ids.has(o.id), `${m.id}: ${o.id}`)
      // 13C: a slot names a topic and an idea, and the bank has a question of that idea in that topic.
      if (o.type === 'quiz' && !o.id) assert.ok(bank.some((q) => q.konsep === o.konsep && q.id.startsWith(o.pool + '-')), `${m.id}: ${o.pool}/${o.konsep}`)
      if (o.type === 'gate-quiz') {
        assert.ok(o.id || o.pool, `${m.id}: a gate-quiz needs an id or a pool`)
        if (o.id) assert.ok(ids.has(o.id), `${m.id}: ${o.id}`)
        if (o.pool) assert.ok(bank.some((q) => q.id.startsWith(o.pool + '-')), `${m.id}: pool ${o.pool}`)
      }
      if (o.type === 'plan') for (const id of o.quizzes) assert.ok(ids.has(id), `${m.id}: ${id}`)
    }
  for (const n of readdirSync(bankDir)) assert.deepEqual(validateTopic(JSON.parse(readFileSync(new URL(n, bankDir), 'utf8'))), [], n)
})

test('The campaign: the whale mission is playable now that diving is built', () => {
  assert.equal(features.dive, true)
  assert.equal(isPlayable(missionById('jejak-paus')), true)
  assert.equal(nextMission('sinyal-darurat').id, 'jejak-paus')
  assert.equal(unlockAfter('sinyal-darurat'), 6)
  assert.equal(unlockAfter('lepas-tambat'), 2)
  assert.equal(unlockAfter('pulang-sebelum-badai'), 13)
  assert.equal(unlockAfter('bintang-penunjuk'), 14)
})

test('Without the dive feature the whale mission shows "coming soon" and is skipped', () => {
  features.dive = false
  try {
    assert.equal(isPlayable(missionById('jejak-paus')), false)
    assert.equal(nextMission('sinyal-darurat').id, 'antar-rempah')
    assert.equal(unlockAfter('sinyal-darurat'), 8)
  } finally {
    features.dive = true
  }
})

test('A coordinate goal has no marker or bearing until help is asked for', () => {
  const run = new MissionRunner(missionById('cari-pelampung'), { x: 100, z: 50, heading: 2 })
  run.update(0.1, boat({ x: 100, z: 50 }))
  const view = run.viewFrom({ x: 100, z: 50 })
  assert.equal(view.bearing, null)
  assert.equal(view.distance, null)
  // 220 m north is -Z, 60 m east is +X, whatever the heading at the start.
  assert.deepEqual(view.coord, { north: 220, east: 60 })
  assert.deepEqual(view.here, { north: 0, east: 0 })
  assert.ok(Math.abs(view.x - 160) < 1e-9 && Math.abs(view.z - -170) < 1e-9)
  assert.equal(run.action, 'assist')
  assert.equal(run.markers.find((m) => m.current).hidden, true)
  run.act()
  assert.equal(run.action, null)
  const helped = run.viewFrom({ x: 100, z: 50 })
  assert.ok(helped.bearing !== null && helped.distance > 200)
  assert.equal(run.markers.find((m) => m.current).hidden, false)
  // The boat's own coordinate follows it.
  assert.deepEqual(run.viewFrom({ x: 130, z: 80 }).here, { north: -30, east: 30 })
})

test('formatCoordinate rounds to 10 m and names the quadrant', () => {
  const names = { n: 'U', s: 'S', e: 'T', w: 'B' }
  assert.equal(formatCoordinate({ north: 220, east: 60 }, names), 'U 220 · T 60')
  assert.equal(formatCoordinate({ north: -34, east: -66 }, names), 'S 30 · B 70')
  assert.equal(formatCoordinate({ north: 0, east: 0 }, names), 'U 0 · T 0')
})

test('A coordinate goal is reached by the position, and help is asked for again at the next one', () => {
  const run = new MissionRunner(missionById('cari-pelampung'), origin)
  run.act()
  const first = run.current
  run.update(0.1, boat())
  const events = run.update(0.1, boat({ x: first.x, z: first.z }))
  assert.ok(events.some((e) => e.type === 'objective-done' && e.index === 0))
  const quiz = events.find((e) => e.type === 'gate-quiz')
  assert.equal(quiz.pool, 'kompas', 'the question follows in the same step, picked from the topic')
  assert.equal(run.action, null, 'a question is not a coordinate goal')
  // The boat stays put: nothing moves on until the question is answered.
  assert.equal(run.update(5, boat()).filter((e) => e.type === 'objective-done').length, 0)
  run.quizDone()
  const next = run.update(0.1, boat())
  assert.ok(next.some((e) => e.type === 'objective-done' && e.index === 1))
  assert.equal(run.action, 'assist', 'the next buoy hides its marker again')
})

test('A quiz goal asks once and finishes only after the answer', () => {
  const run = new MissionRunner({ ...missionById('jalur-suar'), objectives: [{ type: 'quiz', id: 'kompas-4' }], script: [], timer: undefined }, origin)
  const first = run.update(0.1, boat())
  assert.deepEqual(first.filter((e) => e.type === 'quiz'), [{ type: 'quiz', id: 'kompas-4', pool: undefined, konsep: undefined }])
  assert.equal(run.update(1, boat()).filter((e) => e.type === 'quiz').length, 0, 'not asked twice')
  assert.equal(run.done, false)
  run.quizDone()
  run.quizDone() // a second call changes nothing
  assert.equal(run.update(0.1, boat()).at(-1).type, 'mission-complete')
})

test('Planning: two questions in turn, then the time limit is distance ÷ speed + margin', () => {
  const run = new MissionRunner(missionById('pulang-sebelum-badai'), origin)
  assert.equal(run.remaining, null)
  assert.deepEqual(run.update(0.1, boat()).filter((e) => e.type === 'quiz').map((e) => e.id), ['pulang-1'])
  run.quizDone()
  const second = run.update(0.1, boat())
  assert.deepEqual(second.filter((e) => e.type === 'quiz').map((e) => e.id), ['pulang-2'], 'the next question comes straight away')
  assert.equal(run.done, false)
  const planned = missionById('pulang-sebelum-badai').objectives[0]
  assert.equal(planned.distance / planned.speed + planned.margin, 60)
})

test('Planning in full: the answers give a 60 s deadline that really fails the mission', () => {
  const def = missionById('pulang-sebelum-badai')
  const run = new MissionRunner(def, origin)
  const asked = []
  const feed = (events) =>
    events.forEach((e) => {
      if (e.type === 'quiz') {
        asked.push(e.id)
        run.quizDone()
      }
    })
  for (let i = 0; i < 6; i++) feed(run.update(0.1, boat()))
  assert.deepEqual(asked, ['pulang-1', 'pulang-2'])
  assert.equal(Math.round(run.remaining), 60)
  const timer = run.update(0.1, boat())
  assert.equal(timer.filter((e) => e.type === 'mission-failed').length, 0)
  const late = run.update(61, boat())
  assert.equal(late.at(-1).reason, 'time')
})

test('Counting thunder: call, start, stop; a good count asks the distance, a poor one is repeated', () => {
  const def = missionById('jarak-petir')
  const run = new MissionRunner(def, { x: 0, z: 0, heading: 1.2 })
  assert.equal(run.action, 'call')
  assert.equal(run.quietSky, true)
  run.act()
  assert.equal(run.action, 'start')
  const strike = run.update(0.05, boat({ heading: 1.2 })).find((e) => e.type === 'strike')
  assert.equal(strike.distance, 3 * soundSpeed)
  assert.equal(strike.bearing, 1.2)
  run.act()
  assert.equal(run.action, 'stop')
  // Thunder arrives after 3 s of mission time.
  assert.equal(run.update(2.9, boat()).filter((e) => e.type === 'thunder').length, 0)
  assert.equal(run.update(0.2, boat()).filter((e) => e.type === 'thunder').length, 1)
  assert.equal(run.update(1, boat()).filter((e) => e.type === 'thunder').length, 0, 'only once')
  run.act() // stop at about 4.1 s: within a second of 3 s? no, 1.1 s late
  const retry = run.update(0.05, boat())
  assert.ok(retry.some((e) => e.type === 'thunder-retry'))
  assert.equal(run.action, 'call', 'back to the start of the same round')
  assert.equal(run.current.n, 1)
  // A good count this time.
  run.act()
  run.update(0.05, boat())
  run.act()
  run.update(3.2, boat())
  run.act()
  const good = run.update(0.05, boat())
  const ask = good.find((e) => e.type === 'quiz')
  assert.equal(ask.id, 'petir-hitung-1')
  assert.equal(ask.question.pilihan[ask.question.benar], `${3 * soundSpeed} m`)
  assert.equal(run.action, null)
  run.quizDone()
  const done = run.update(0.05, boat())
  assert.ok(done.some((e) => e.type === 'objective-done' && e.index === 0))
  assert.equal(run.current.n, 2)
  assert.equal(run.action, 'call')
})

test('Thunder maths: the delay is distance ÷ 343 and the count has a one second tolerance', () => {
  assert.equal(thunderDelay(1029), 3)
  assert.ok(countAccepted(3.9, 3) && countAccepted(2.1, 3))
  assert.ok(!countAccepted(4.1, 3) && !countAccepted(1.9, 3))
  const q = thunderQuestion(2, 2.4)
  assert.equal(q.pilihan[q.benar], '686 m')
  assert.equal(new Set(q.pilihan).size, 3)
  assert.match(q.pembahasan, /2 detik × 343/)
  // A count of one second must not give a zero or negative distance.
  assert.ok(thunderQuestion(1, 0.2).pilihan.every((p) => parseInt(p) > 0))
  // The question works with the quiz engine.
  const session = new QuizSession([])
  session.add(q)
  const asked = session.ask(q.id)
  assert.equal(asked.choices[asked.correct], '686 m')
})

test('Diving: the whale must stay within range for the hold time', () => {
  const run = new MissionRunner({ ...missionById('jejak-paus'), objectives: [{ type: 'dive-find' }], script: [] }, origin)
  assert.equal(run.update(5, boat()).length, 0, 'at the surface nothing counts')
  run.update(0.6, boat({ whaleDistance: 10 }))
  run.update(0.6, boat({ whaleDistance: 30 })) // lost it: the hold starts over
  assert.equal(run.done, false)
  run.update(0.6, boat({ whaleDistance: 10 }))
  assert.equal(run.done, false)
  assert.equal(run.update(0.5, boat({ whaleDistance: 10 })).at(-1).type, 'mission-complete')
})

test('Mission 6 (Jejak Paus) can be finished: dive, stay near the whale, answer three whale questions', async () => {
  const { autopilot, startDive, stepDive, whaleDistance } = await import('../src/dive/dive.ts')
  for (const heading of [0, 1.3, 3, -2]) {
    const run = new MissionRunner(missionById('jejak-paus'), { x: 0, z: 0, heading })
    const d = startDive(heading)
    const asked = []
    let result
    for (let t = 0; t < 120 && !result; t += 0.05) {
      stepDive(d, autopilot(d), 0.05)
      for (const e of run.update(0.05, { x: d.x, z: d.z, speed: 0, heading: d.heading, hull: 100, whaleDistance: whaleDistance(d) })) {
        if (e.type === 'quiz') {
          asked.push(e.konsep)
          run.quizDone()
        }
        if (e.type === 'mission-complete') result = e
      }
    }
    assert.ok(result, `heading ${heading}: not finished, whale ${whaleDistance(d).toFixed(1)} m`)
    assert.deepEqual(asked, ['paus-bernapas', 'paus-semburan', 'paus-naik-permukaan'])
  }
})

test('An autopilot finishes Mission 2 (Cari Pelampung) with no marker, answering three compass questions', () => {
  for (const heading of [0, 2.2]) {
    const result = sail(missionById('cari-pelampung'), { limit: 600, heading })
    assert.equal(result.type, 'mission-complete', `heading ${heading}: ${JSON.stringify({ ...result, events: result.events.length })}`)
    assert.deepEqual(result.events.filter((e) => e.type === 'gate-quiz').map((e) => e.pool), ['kompas', 'kompas', 'kompas'])
    assert.ok(result.time <= 240, `took ${result.time}s`)
  }
})

test('An autopilot finishes Mission 4 (Jarak Petir): three counts, three distance questions, one thunder question', () => {
  const result = sail(missionById('jarak-petir'))
  assert.equal(result.type, 'mission-complete', JSON.stringify({ ...result, events: result.events.length }))
  assert.deepEqual(result.events.filter((e) => e.type === 'strike').map((e) => e.distance), [1029, 686, 1715])
  assert.deepEqual(result.events.filter((e) => e.type === 'quiz').map((e) => e.id ?? e.konsep), ['petir-hitung-1', 'petir-hitung-2', 'petir-hitung-3', 'petir-kilat-guntur'])
})

test('An autopilot finishes Mission 8 (Pulang Sebelum Badai) inside the 60 s the answers give', () => {
  for (const heading of [0, 1, 4]) {
    const result = sail(missionById('pulang-sebelum-badai'), { heading })
    assert.equal(result.type, 'mission-complete', `heading ${heading}: ${JSON.stringify({ ...result, events: result.events.length })}`)
    assert.ok(result.time < 60, `took ${result.time}s`)
    assert.deepEqual(result.events.filter((e) => e.type === 'quiz').map((e) => e.id), ['pulang-1', 'pulang-2'])
    assert.equal(result.events.filter((e) => e.type === 'timer')[0].seconds, 60)
  }
})

test('Progress migration keeps finished missions open by id, in the new order', () => {
  const campaign = missions.map((m) => ({ id: m.id, unlocks: unlockAfter(m.id) }))
  const stars = { stars: 2, time: 90 }
  // Before: Lepas Tambat and Jalur Suar done (old numbers 1 and 2, so 3 was open).
  const old = { ...emptyProgress(), unlocked: 3, best: { 'lepas-tambat': stars, 'jalur-suar': stars } }
  const migrated = migrateProgress(old, campaign)
  assert.equal(migrated.unlocked, 4, 'Jalur Suar is now mission 3, so 4 opens')
  assert.deepEqual(Object.keys(migrated.best), ['lepas-tambat', 'jalur-suar'])
  // Cahaya Pulang opened the end of the campaign; its stars are not carried to the merged mission.
  const finished = migrateProgress({ ...emptyProgress(), unlocked: 6, best: { 'cahaya-pulang': stars, 'lepas-tambat': stars } }, campaign)
  assert.equal(finished.unlocked, missions.length, 'the whole campaign was open, the bonus missions included')
  assert.equal(finished.best['pulang-sebelum-badai'], undefined)
  assert.deepEqual(Object.keys(finished.best), ['lepas-tambat'])
  // Nothing finished: nothing opens. Migrating twice changes nothing.
  assert.equal(migrateProgress(emptyProgress(), campaign).unlocked, 1)
  assert.deepEqual(migrateProgress(migrated, campaign), migrated)
  // Other fields survive.
  const rich = { ...old, journal: ['whale'], distance: 1234, edu: { 'kompas-1': { tries: 1, firstTry: true } } }
  const kept = migrateProgress(rich, campaign)
  assert.deepEqual([kept.journal, kept.distance, kept.edu], [rich.journal, rich.distance, rich.edu])
  // Finishing the last playable mission before the gated one opens the one after it.
  const afterFive = recordResult(emptyProgress(), 'sinyal-darurat', unlockAfter('sinyal-darurat') - 1, 3, 100)
  assert.equal(afterFive.unlocked, 6, 'the whale mission (6) opens now that diving exists')
  features.dive = false
  try {
    const gated = recordResult(emptyProgress(), 'sinyal-darurat', unlockAfter('sinyal-darurat') - 1, 3, 100)
    assert.equal(gated.unlocked, 8, 'with diving missing, the one after the whale mission opens')
  } finally {
    features.dive = true
  }
})

test('Bintang Penunjuk: the goal lies due south, the compass and radar go dark until assist', () => {
  const def = missionById('bintang-penunjuk')
  assert.equal(def.calm, true)
  assert.equal(def.encounters, false)
  const run = new MissionRunner(def, { x: 100, z: 50, heading: 0.7 })
  assert.equal(run.action, 'assist')
  assert.equal(run.blind, true)
  run.act()
  assert.equal(run.blind, false, 'asking for help brings the instruments back')
  assert.equal(run.action, null)
  const view = run.viewFrom({ x: 100, z: 50 })
  assert.ok(Math.abs(view.x - 100) < 1e-6, 'same x: straight south of the start, whatever the heading')
  assert.ok(Math.abs(view.z - 500) < 1e-6)
  assert.ok(Math.abs(view.distance - 450) < 1e-6)
})

test('Bintang Penunjuk completes after the south point and three star questions', () => {
  const def = missionById('bintang-penunjuk')
  const run = new MissionRunner(def, origin)
  assert.deepEqual(def.objectives.filter((o) => o.type === 'quiz').map((o) => o.konsep), ['bintang-gerak-semu', 'bintang-rasi-pari', 'bintang-navigasi-malam'])
  const far = run.update(1, boat({ x: 0, z: 300 }))
  assert.equal(far.some((e) => e.type === 'objective-done'), false, 'short of the 60 m ring')
  const near = run.update(1, boat({ x: 30, z: 420 }))
  assert.ok(near.some((e) => e.type === 'objective-done' && e.index === 0))
  assert.equal(run.blind, false, 'after the south point the instruments are back')
  const asked = []
  let end
  for (let i = 0; i < 6 && !end; i++) {
    for (const e of i === 0 ? near : run.update(1, boat({ x: 30, z: 420 }))) {
      if (e.type === 'quiz') {
        asked.push(e.konsep)
        run.quizDone()
      }
      if (e.type === 'mission-complete') end = e
    }
  }
  assert.deepEqual(asked, ['bintang-gerak-semu', 'bintang-rasi-pari', 'bintang-navigasi-malam'])
  assert.ok(end, 'the mission ends')
})

// ---- 12A: checkpoints ----

const at = (m, over = {}) => boat({ x: m.x, z: m.z, ...over })
const onlyType = (events, type) => events.filter((e) => e.type === type)

test('Checkpoint: finishing a reach, rescue or coordinate goal saves where to start again', () => {
  const def = missionById('sinyal-darurat') // beacon, raft, raft, quiz
  const run = new MissionRunner(def, origin)
  assert.equal(run.checkpoint, null)
  run.update(5, boat({ speed: 5 }))
  const beacon = run.markers[0]
  const events = run.update(1, at(beacon, { heading: 0.4, hull: 88, speed: 5 }))
  assert.deepEqual(onlyType(events, 'checkpoint').map((e) => e.index), [1])
  const cp = run.checkpoint
  assert.equal(cp.index, 1, 'resume at the next goal')
  assert.equal(cp.x, beacon.x)
  assert.equal(cp.z, beacon.z)
  assert.equal(cp.heading, 0.4)
  assert.equal(cp.hull, 88)
  assert.equal(Math.round(cp.elapsed), 6)
  // A rescue is a checkpoint too, once the hold is complete.
  const raft = run.markers[1]
  for (let i = 0; i < 40; i++) run.update(0.1, at(raft, { speed: 1 }))
  assert.equal(run.checkpoint.index, 2)
})

test('Checkpoint: questions and the last goal do not make one', () => {
  const run = new MissionRunner(missions[0], origin) // three buoys
  const events = []
  for (const m of run.markers) events.push(...run.update(1, at(m)))
  assert.equal(onlyType(events, 'checkpoint').length, 2, 'buoys 1 and 2; the last one ends the mission')
  assert.equal(run.checkpoint.index, 2)

  const seeker = new MissionRunner(missionById('cari-pelampung'), origin) // coordinate, quiz, coordinate, ...
  seeker.update(0.1, boat({ x: 60, z: -220 })) // the first coordinate (north 220, east 60)
  assert.equal(seeker.checkpoint.index, 1)
  const before = seeker.checkpoint
  seeker.update(0.1, boat({ x: 60, z: -220 }))
  seeker.quizDone()
  seeker.update(0.1, boat({ x: 60, z: -220 }))
  assert.equal(seeker.checkpoint, before, 'answering a question keeps the same checkpoint')
})

test('Checkpoint: Sulit allows one, the first; zero turns them off', () => {
  const play = (options) => {
    const run = new MissionRunner(missions[0], origin, options)
    for (const m of run.markers.slice(0, 2)) run.update(1, at(m, { hull: 90 }))
    return run
  }
  const one = play({ maxCheckpoints: 1 })
  assert.equal(one.checkpoint.index, 1, 'the first stays')
  const none = play({ maxCheckpoints: 0 })
  assert.equal(none.checkpoint, null)
  assert.equal(play({}).checkpoint.index, 2, 'unlimited by default: the latest')
})

test('Checkpoint: starting again resumes at that goal, with the clock, hull and score cost', () => {
  const def = missionById('sinyal-darurat')
  const first = new MissionRunner(def, origin)
  first.update(30, boat({ speed: 5 }))
  first.update(1, at(first.markers[0], { speed: 5, hull: 80 }))
  const cp = first.checkpoint
  const second = new MissionRunner(def, origin, { resume: cp })
  assert.equal(second.current.index, 1)
  assert.equal(second.elapsed, cp.elapsed)
  assert.deepEqual(second.markers.map((m) => [m.done, m.current]), [[true, false], [false, true], [false, false]])
  const events = []
  events.push(...second.update(0.1, boat({ x: 5000, z: 5000 })))
  for (let i = 0; i < 40; i++) events.push(...second.update(0.1, at(second.markers[1], { speed: 1 })))
  for (let i = 0; i < 40; i++) events.push(...second.update(0.1, at(second.markers[2], { speed: 1 })))
  const quiz = events.find((e) => e.type === 'quiz')
  assert.equal(quiz.konsep, 'keselamatan-apung')
  second.quizDone()
  const end = second.update(0.1, at(second.markers[2], { hull: 100 })).find((e) => e.type === 'mission-complete')
  assert.ok(end, 'finishes without replaying the beacon')
  assert.equal(end.score, Math.round(1000 + Math.max(0, def.par - end.time) * 5 + 100 * 3) - 200)
})

test('Checkpoint: the time star is still possible after resuming', () => {
  const def = missions[0]
  const first = new MissionRunner(def, origin)
  first.update(10, boat())
  first.update(1, at(first.markers[0]))
  const second = new MissionRunner(def, origin, { resume: first.checkpoint })
  const end = []
  for (const m of second.markers.slice(1)) end.push(...second.update(1, at(m)))
  assert.deepEqual(end.at(-1).goals, [true, true, true])
})

test('Checkpoint: the plan deadline and the earlier help request survive the restart', () => {
  const def = missionById('pulang-sebelum-badai')
  const run = new MissionRunner(def, origin)
  const feed = (events) => events.forEach((e) => e.type === 'quiz' && run.quizDone())
  for (let i = 0; i < 6; i++) feed(run.update(0.1, boat()))
  run.update(0.1, at(run.markers[0])) // the light
  const cp = run.checkpoint
  assert.equal(cp.index, 2)
  assert.ok(cp.deadline > cp.elapsed)
  const again = new MissionRunner(def, origin, { resume: cp })
  assert.ok(Math.abs(again.remaining - (cp.deadline - cp.elapsed)) < 1e-9)
  assert.equal(again.update(0.1, boat({ x: 9999, z: 9999 })).filter((e) => e.type === 'quiz').length, 0, 'no questions asked twice')
})

test('Checkpoint: scripted steps already played are not replayed', () => {
  const def = {
    ...missions[0],
    objectives: [
      { type: 'reach', kind: 'buoy', at: { fwd: 100, right: 0 }, radius: 18 },
      { type: 'reach', kind: 'buoy', at: { fwd: 200, right: 0 }, radius: 18 },
    ],
    script: [
      { at: 1, action: { do: 'hint', key: 'hint.throttle' } },
      { at: 50, action: { do: 'hint', key: 'hint.turn' } },
    ],
  }
  const run = new MissionRunner(def, origin)
  const events = run.update(10, boat())
  assert.deepEqual(onlyType(events, 'hint').map((e) => e.key), ['hint.throttle'])
  run.update(1, at(run.markers[0]))
  const resumed = new MissionRunner(def, origin, { resume: run.checkpoint })
  assert.deepEqual(onlyType(resumed.update(1, boat()), 'hint'), [])
  assert.deepEqual(onlyType(resumed.update(60, boat()), 'hint').map((e) => e.key), ['hint.turn'])
})

test('A failed mission still reports the checkpoint it can restart from', () => {
  const def = missionById('sinyal-darurat')
  const run = new MissionRunner(def, origin)
  run.update(1, at(run.markers[0], { hull: 90 }))
  const end = run.update(1, boat({ hull: 0 })).at(-1)
  assert.equal(end.type, 'mission-failed')
  assert.equal(run.checkpoint.index, 1)
})

// ── 12B: wind in Mission 1 ──
test('Mission 1 has wind from ahead on the port side, and the second buoy is in the dead zone', async () => {
  const { sailZone, trueWindAngle } = await import('../src/simulation/wind.ts')
  const m = missionById('lepas-tambat')
  assert.ok(m.wind && m.wind.speed > 0)
  assert.ok(m.wind.from < 0 && Math.abs(m.wind.from) < Math.PI / 2, 'ahead and to port')
  // Bearings between the start and the three buoys (heading 0: x is starboard, -z is ahead).
  const pts = [{ x: 0, z: 0 }]
  for (const o of m.objectives) pts.push({ x: o.at.right, z: -o.at.fwd })
  const zones = []
  for (let i = 1; i < pts.length; i++) {
    const bearing = Math.atan2(pts[i].x - pts[i - 1].x, -(pts[i].z - pts[i - 1].z))
    zones.push(sailZone(trueWindAngle(m.wind.from, bearing), 0))
  }
  assert.equal(zones[0], 'close', 'the first buoy is a close reach')
  assert.equal(zones[1], 'luff', 'the second buoy needs a zig-zag')
  assert.equal(zones[2], 'beam', 'the third buoy is the fast leg')
  // The tutorial hint exists in both languages.
  assert.ok(m.script.some((s) => s.action.do === 'hint' && s.action.key === 'hint.tack'))
})

test('Other missions have no wind yet (they drive as before)', () => {
  for (const m of missions) if (m.number !== 1) assert.equal(m.wind, undefined, m.id)
})

test('A gate-quiz objective asks once, waits for the answer, then moves on', () => {
  const def = { ...missionById('jalur-suar'), objectives: [{ type: 'gate-quiz', pool: 'kompas', reward: 'isi-surya' }, { type: 'survive', seconds: 1 }], script: [], timer: undefined }
  const run = new MissionRunner(def, origin)
  const first = run.update(0.1, boat())
  assert.deepEqual(first.filter((e) => e.type === 'gate-quiz'), [{ type: 'gate-quiz', id: undefined, pool: 'kompas', reward: 'isi-surya' }])
  assert.equal(run.update(5, boat()).filter((e) => e.type === 'objective-done').length, 0, 'waits for the answer')
  assert.equal(run.update(1, boat()).filter((e) => e.type === 'gate-quiz').length, 0, 'not asked twice')
  run.quizDone()
  assert.ok(run.update(0.1, boat()).some((e) => e.type === 'objective-done' && e.index === 0))
})
