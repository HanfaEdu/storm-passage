import assert from 'node:assert/strict'
import test from 'node:test'
import { chartOf } from '../src/edu/chart.ts'
import { averageSpeed, badges, conclude, judge, judgePrediction, maxEntries, maxSamples, motionBearing, newEntry, predict, record, sanitizeNotebook, thin } from '../src/edu/notebook.ts'
import { conclusionQuestion, dataLine, isStraight } from '../src/edu/science-questions.ts'
import { QuizSession } from '../src/edu/quiz.ts'
import { bearingOfDirection, directions } from '../src/edu/forms.ts'
import { emptyProgress, sanitizeProgress, recordResult } from '../src/game/progress.ts'
import { spawn, step } from '../src/world/phenomena.ts'

/** Readings made from the real phenomenon model, so the checks follow the simulation. */
function readings(kind, windFrom, boat = { x: 0, z: 120 }) {
  const origin = { x: 0, z: 0, heading: 0 }
  let p = spawn({ kind, at: { fwd: 200, right: 0 }, start: 0, heading: 1.2, speed: 8 }, origin, { from: windFrom, speed: 8 }, 0)
  const samples = []
  for (let t = 0; t <= 40; t += 0.5) {
    if (t % 2 === 0) samples.push({ t, x: p.x, z: p.z, d: Math.hypot(boat.x - p.x, boat.z - p.z) })
    p = step(p, 0.5)
  }
  return samples
}
const make = (kind, windFrom) => ({ ...newEntry('m', kind), samples: readings(kind, windFrom), windFrom, windSpeed: 8 })

test('motion bearing and speed come from the readings; too little movement gives null', () => {
  assert.equal(motionBearing([]), null)
  assert.equal(motionBearing([{ t: 0, x: 0, z: 0, d: 1 }]), null)
  assert.equal(motionBearing([{ t: 0, x: 0, z: 0, d: 1 }, { t: 5, x: 1, z: -1, d: 1 }]), null, 'under 5 m')
  assert.ok(Math.abs(motionBearing([{ t: 0, x: 0, z: 0, d: 1 }, { t: 5, x: 50, z: 0, d: 1 }]) - Math.PI / 2) < 1e-9)
  assert.equal(averageSpeed([{ t: 0, x: 0, z: 0, d: 1 }, { t: 5, x: 30, z: 40, d: 1 }]), 10)
  assert.equal(averageSpeed([{ t: 3, x: 0, z: 0, d: 1 }, { t: 3, x: 9, z: 9, d: 1 }]), null)
})

test('a guess is right when it is within 22.5° of the real motion, for every point of the compass', () => {
  for (const d of directions) {
    const b = bearingOfDirection(d)
    assert.equal(judgePrediction(d, b), true)
    assert.equal(judgePrediction(d, b + 0.38), true, '21.8° off')
    assert.equal(judgePrediction(d, b - 0.38), true)
    assert.equal(judgePrediction(d, b + 0.41), false, '23.5° off')
    assert.equal(judgePrediction(d, b + Math.PI), false)
  }
  // Across the 0 / 360° seam.
  assert.equal(judgePrediction('U', -0.2), true)
  assert.equal(judgePrediction('U', 2 * Math.PI + 0.2), true)
})

test('judge: a waterspout drifting with the wind goes where the wind blows to; a wrong guess is marked, not punished', () => {
  const e = make('waterspout', 1.0) // wind from 57° → blows to 237° (Barat Daya)
  const right = judge(predict(e, 'BD'))
  assert.equal(right.actual, 'BD')
  assert.equal(right.result, 'benar')
  const wrong = judge(predict(e, 'TL'))
  assert.equal(wrong.actual, 'BD')
  assert.equal(wrong.result, 'salah')
  assert.equal(judge(e).result, null, 'no guess, no verdict')
  assert.equal(judge(newEntry('m', 'ship')).actual, null, 'no readings')
})

test('the conclusion "moves with the wind" is built only when the data supports it, and is consistent with the sim', () => {
  for (const from of [0.3, 1.0, 2.2, -1.5, 3.5]) {
    const e = make('waterspout', from)
    const q = conclusionQuestion(e)
    assert.ok(q, `wind ${from}`)
    assert.equal(q.benar, 0)
    assert.match(q.pilihan[0], /searah/)
    assert.equal(q.pilihan.length, 3)
    assert.equal(new Set(q.pilihan).size, 3)
    assert.match(q.tanya, /Catatanmu/)
  }
  // Data that does not show the motion following the wind gives no conclusion to claim.
  const odd = { ...make('waterspout', 1.0), windFrom: 1.0 + Math.PI }
  assert.equal(conclusionQuestion(odd), null)
  assert.equal(conclusionQuestion({ ...make('waterspout', 1.0), windFrom: null }), null)
  assert.equal(conclusionQuestion(newEntry('m', 'waterspout')), null, 'no data, no question')
})

test('the ship conclusion names the real direction and the question works in a quiz session', () => {
  const e = make('ship', 0.5)
  const q = conclusionQuestion(e)
  assert.ok(q)
  assert.match(q.pilihan[0], /lurus/)
  assert.ok(dataLine(e).includes('m/detik'))
  // A ship that turned halfway has no "goes straight" conclusion to claim.
  const mid = e.samples[Math.floor(e.samples.length / 2)]
  const turned = { ...e, samples: e.samples.map((s, i, all) => (i > all.length / 2 ? { ...s, x: mid.x - (s.x - mid.x), z: mid.z - (s.z - mid.z) } : s)) }
  assert.equal(conclusionQuestion(turned), null)
  const session = new QuizSession([q], () => 0.3)
  const asked = session.ask(q.id)
  assert.equal(asked.choices[asked.correct], q.pilihan[0])
  assert.equal(session.answer(asked.correct).verdict, 'benar')
})

test('record: replaces by id, counts runs, thins samples and keeps at most 200 entries', () => {
  let book = []
  const e = make('ship', 0.5)
  book = record(book, e)
  book = record(book, { ...e, prediction: 'T' })
  assert.equal(book.length, 1)
  assert.equal(book[0].runs, 2)
  assert.equal(book[0].prediction, 'T')
  assert.ok(book[0].samples.length <= maxSamples)
  assert.equal(thin(e.samples).at(0).t, e.samples[0].t)
  assert.equal(thin(e.samples).at(-1).t, e.samples.at(-1).t)
  let many = []
  for (let i = 0; i < 230; i++) many = record(many, { ...e, id: `m${i}:ship`, mission: `m${i}` })
  assert.equal(many.length, maxEntries)
  assert.equal(many.at(-1).id, 'm229:ship')
})

test('thin handles short lists', () => {
  assert.deepEqual(thin([]), [])
  const one = [{ t: 0, x: 0, z: 0, d: 0 }]
  assert.deepEqual(thin(one), one)
})

test('badges: watcher, forecaster, researcher, sea expert', () => {
  const e = make('ship', 0.5)
  let book = []
  assert.deepEqual(badges(book, { experiments: 0, natureCards: 0 }).map((b) => b.earned), [false, false, false, false])
  for (let i = 0; i < 5; i++) book = record(book, { ...judge(predict(e, 'T')), id: 'm:ship' })
  const b = badges(book, { experiments: 3, natureCards: 8 })
  assert.equal(b[0].earned, true, 'five observations (runs)')
  assert.equal(b[2].earned, true)
  assert.equal(b[3].earned, true)
  assert.equal(b[0].have, 5)
  assert.equal(badges(book, { experiments: 0, natureCards: 3 })[3].have, 3)
})

test('the notebook survives a round trip and bad files never break progress', () => {
  const e = conclude(judge(predict(make('waterspout', 1.0), 'BD')), 'Searah angin.', true)
  const book = record([], e)
  const back = sanitizeNotebook(JSON.parse(JSON.stringify(book)))
  assert.deepEqual(back, book)
  assert.deepEqual(sanitizeNotebook(null), [])
  assert.deepEqual(sanitizeNotebook('x'), [])
  assert.deepEqual(sanitizeNotebook([null, 5, { id: 1 }, { id: 'a', mission: 'b', kind: 'whale' }]), [])
  const odd = sanitizeNotebook([{ id: 'a:ship', mission: 'a', kind: 'ship', samples: [{ t: 1, x: 'q' }, { t: 1, x: 2, z: 3, d: 4 }], prediction: 'ZZ', result: 'ok', runs: -4 }])
  assert.equal(odd[0].samples.length, 1)
  assert.equal(odd[0].prediction, null)
  assert.equal(odd[0].result, null)
  assert.equal(odd[0].runs, 1)
  // An old progress file without a notebook is read as empty, and results keep the notebook.
  assert.deepEqual(emptyProgress().notebook, [])
  assert.deepEqual(sanitizeProgress({ unlocked: 2 }).notebook, [])
  const p = { ...emptyProgress(), notebook: book }
  assert.deepEqual(recordResult(p, 'x', 1, 3, 10).notebook, book)
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(p))).notebook, book)
})

test('chart: no points, one point, equal values and bad numbers never give NaN', () => {
  assert.equal(chartOf([], 200, 100).empty, true)
  assert.equal(chartOf([], 200, 100).path, '')
  const one = chartOf([{ x: 3, y: 5 }], 200, 100)
  assert.equal(one.empty, false)
  assert.equal(one.path, '')
  assert.equal(one.dots.length, 1)
  const flat = chartOf([{ x: 0, y: 4 }, { x: 10, y: 4 }], 200, 100)
  assert.ok(!flat.path.includes('NaN'))
  const bad = chartOf([{ x: NaN, y: 1 }, { x: 1, y: Infinity }], 200, 100)
  assert.equal(bad.empty, true)
  const normal = chartOf([{ x: 0, y: 180 }, { x: 10, y: 120 }, { x: 20, y: 60 }], 200, 100)
  assert.match(normal.path, /^M\d/)
  assert.ok(normal.dots.every((d) => d.x >= 0 && d.x <= 200 && d.y >= 0 && d.y <= 100))
  assert.ok(normal.dots[0].y < normal.dots[2].y, 'a falling line goes down the screen')
})

test('isStraight: a right-angle turn is not straight, a steady line is', () => {
  const line = [0, 1, 2, 3, 4].map((i) => ({ t: i, x: i * 10, z: 0, d: 100 }))
  assert.equal(isStraight(line, Math.PI / 2), true)
  const turn = [...line, ...[1, 2, 3].map((i) => ({ t: 4 + i, x: 40, z: -i * 10, d: 100 }))]
  assert.equal(isStraight(turn, Math.PI / 2), false)
  assert.equal(isStraight([], 0), true)
})
