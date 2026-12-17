import assert from 'node:assert/strict'
import test from 'node:test'
import { directions } from '../src/edu/forms.ts'
import { fieldQuestion, headingQuestion, radarQuestion, roundRadar, windQuestion } from '../src/edu/field.ts'
import { validateTopic, QuizSession } from '../src/edu/quiz.ts'

const wrap = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)

test('wind question: the answer is the compass point the wind comes from, for all eight points', () => {
  directions.forEach((d, i) => {
    const q = windQuestion(1, (i * Math.PI) / 4)
    assert.equal(q.bentuk, 'arah')
    assert.equal(q.jawabArah, d)
  })
  // Slightly off a point still rounds to it, and negative / large angles work.
  assert.equal(windQuestion(1, -0.2).jawabArah, 'U')
  assert.equal(windQuestion(1, wrap(-Math.PI / 2) + 2 * Math.PI).jawabArah, 'B')
  assert.equal(windQuestion(1, 0.7).jawabArah, 'TL')
})

test('heading question reads the compass', () => {
  assert.equal(headingQuestion(1, Math.PI).jawabArah, 'S')
  assert.equal(headingQuestion(2, (7 * Math.PI) / 4).jawabArah, 'BL')
  assert.equal(headingQuestion(3, 0).id, 'lapangan-haluan-3')
})

test('radar question: distance is rounded to 50 m and a 50 m error is accepted', () => {
  assert.equal(roundRadar(123), 100)
  assert.equal(roundRadar(126), 150)
  assert.equal(roundRadar(10), 50)
  const q = radarQuestion(1, 412)
  assert.equal(q.jawabAngka, 400)
  const session = new QuizSession([q])
  session.ask(q.id)
  assert.equal(session.submit(450).verdict, 'benar')
  session.ask(q.id)
  assert.equal(session.submit(500).verdict, 'salah')
})

test('fieldQuestion gives nothing when the world has nothing to ask about', () => {
  assert.equal(fieldQuestion('wind', 1, { heading: 0 }), null)
  assert.equal(fieldQuestion('wind', 1, { heading: 0, windFrom: null }), null)
  assert.equal(fieldQuestion('radar', 1, { heading: 0, radar: null }), null)
  assert.equal(fieldQuestion('radar', 1, { heading: 0, radar: 0 }), null)
  assert.equal(fieldQuestion('heading', 1, { heading: Number.NaN }), null)
  assert.ok(fieldQuestion('wind', 1, { heading: 0, windFrom: 1 }))
  assert.ok(fieldQuestion('radar', 1, { heading: 0, radar: 180 }))
})

test('field questions are valid questions of their topic', () => {
  const list = [windQuestion(1, 1), radarQuestion(1, 220), headingQuestion(1, 2)]
  assert.deepEqual(validateTopic({ topik: 'lapangan', mapel: 'IPAS', kelas: 6, soal: list }), [])
})
