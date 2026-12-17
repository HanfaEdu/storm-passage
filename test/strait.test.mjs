import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { gateable } from '../src/edu/forms.ts'
import { straitPlan, straitPool, straitPools, stormBack, straitWaveSide } from '../src/game/strait.ts'
import { MissionRunner } from '../src/game/mission-runner.ts'
import { missionById } from '../src/game/missions.ts'

test('Easy asks 3 questions with waves at 60%; the others ask all at full height', () => {
  assert.deepEqual(straitPlan('mudah', 5), { questions: 3, waveScale: 0.6 })
  assert.deepEqual(straitPlan('normal', 5), { questions: 5, waveScale: 1 })
  assert.deepEqual(straitPlan('sulit', 5), { questions: 5, waveScale: 1 })
  assert.equal(straitPlan('mudah', 2).questions, 2)
  assert.equal(straitPlan('normal', 0).questions, 1)
})

test('the storm is pushed back by right answers, within 0..1', () => {
  assert.equal(stormBack(0, 5), 0)
  assert.equal(stormBack(5, 5), 1)
  assert.equal(stormBack(2, 5), 0.4)
  assert.equal(stormBack(9, 5), 1)
  assert.equal(stormBack(-1, 5), 0)
  assert.equal(stormBack(1, 0), 0)
})

test('five guard questions come from five different topics, and the wave side alternates', () => {
  const five = [0, 1, 2, 3, 4].map(straitPool)
  assert.equal(new Set(five).size, 5)
  assert.equal(straitPool(straitPools.length), straitPools[0])
  assert.equal(straitPool(-1), straitPools[straitPools.length - 1])
  assert.notEqual(straitWaveSide(0), straitWaveSide(1))
})

test('every guard topic has enough short questions that fit gates', () => {
  const dir = new URL('../src/edu/soal/', import.meta.url)
  for (const pool of straitPools) {
    const file = readdirSync(dir).find((n) => n === `${pool}.json`)
    assert.ok(file, pool)
    const soal = JSON.parse(readFileSync(new URL(file, dir), 'utf8')).soal
    assert.ok(soal.filter((s) => gateable(s)).length >= 3, `${pool} has too few gate questions`)
  }
})

const origin = { x: 0, z: 0, heading: 0 }
const boat = (over = {}) => ({ x: 0, z: 0, speed: 5, heading: 0, hull: 100, ...over })

test('Chapters 1 and 2 end with the Strait Guard (missions 4 and 8)', () => {
  for (const id of ['jarak-petir', 'pulang-sebelum-badai']) {
    const last = missionById(id).objectives.at(-1)
    assert.equal(last.type, 'strait-guard', id)
    assert.equal(last.questions, 5)
  }
})

test('The Strait Guard asks once, waits, does not count its time, and clears an old deadline', () => {
  const def = { ...missionById('jarak-petir'), objectives: [{ type: 'strait-guard', questions: 5 }], script: [], timer: 10 }
  const run = new MissionRunner(def, origin)
  const first = run.update(1, boat())
  assert.deepEqual(first.filter((e) => e.type === 'strait'), [{ type: 'strait', questions: 5 }])
  const clock = run.elapsed
  // Minutes pass while the guard asks; the 10 s limit and the clock do not run.
  let events = []
  for (let i = 0; i < 100; i++) events.push(...run.update(1, boat()))
  assert.equal(events.filter((e) => e.type === 'mission-failed').length, 0)
  assert.equal(events.filter((e) => e.type === 'strait').length, 0, 'not asked twice')
  assert.equal(run.elapsed, clock)
  run.quizDone()
  const end = run.update(0.1, boat()).find((e) => e.type === 'mission-complete')
  assert.ok(end)
})

test('The Strait Guard does not hide a lost hull: the mission still fails', () => {
  const def = { ...missionById('jarak-petir'), objectives: [{ type: 'strait-guard', questions: 5 }], script: [] }
  const run = new MissionRunner(def, origin)
  run.update(1, boat())
  const events = run.update(1, boat({ hull: 0 }))
  assert.ok(events.some((e) => e.type === 'mission-failed' && e.reason === 'hull'))
})
